import Decimal from "decimal.js";
import { ApprovalDocumentType, DocumentKind, DocumentStatus, InventoryMovementType, Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireTenant } from "@/lib/auth";
import { body, json } from "@/lib/http";
import { ApiError, errorResponse } from "@/lib/errors";
import { positiveQuantity, trimmed } from "@/lib/validation";
import { canShipQuantity, decimal, shipmentLineCalculation } from "@/lib/finance";
import { createAutoApprovals, nextDocumentNumber } from "@/lib/documents";

const createSchema = z.object({
  salesOrderId: z.string().uuid(),
  manualOverride: z.boolean().default(false),
  overrideReason: z.string().trim().max(1000).optional(),
  lines: z.array(z.object({ salesOrderLineId: z.string().uuid(), quantity: positiveQuantity })).min(1).max(200),
});
const include = {
  salesOrder: { select: { id: true, number: true, customerId: true } },
  lines: { include: { sku: { select: { id: true, code: true, name: true, unit: true } } } },
} satisfies Prisma.ShipmentInclude;

export async function GET(request: Request) {
  try {
    const auth = await requireTenant(Role.TENANT_ADMIN, Role.SALES, Role.WAREHOUSE, Role.FINANCE, Role.MANAGER);
    return json(await prisma.shipment.findMany({
      where: { tenantId: auth.tenantId },
      include,
      orderBy: { createdAt: "desc" },
    }));
  } catch (error) {
    return errorResponse(error, request);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireTenant(Role.TENANT_ADMIN, Role.WAREHOUSE, Role.FINANCE, Role.MANAGER);
    const input = await body(request, createSchema);
    if (input.manualOverride && auth.role !== Role.FINANCE) throw new ApiError(403, "OVERRIDE_FINANCE_ONLY");
    if (input.manualOverride && !input.overrideReason) throw new ApiError(400, "OVERRIDE_REASON_REQUIRED");
    if (new Set(input.lines.map((line) => line.salesOrderLineId)).size !== input.lines.length) {
      throw new ApiError(400, "SAME_LINE_DUPLICATED");
    }

    const shipment = await prisma.$transaction(async (tx) => {
      const order = await tx.salesOrder.findFirst({
        where: { id: input.salesOrderId, tenantId: auth.tenantId },
        include: { customer: true, lines: true },
      });
      if (!order) throw new ApiError(404, "NOT_FOUND");
      const orderLineMap = new Map(order.lines.map((line) => [line.id, line]));
      if (input.lines.some((line) => !orderLineMap.has(line.salesOrderLineId))) {
        throw new ApiError(422, "VALIDATION_ERROR");
      }
      for (const line of input.lines) {
        const orderLine = orderLineMap.get(line.salesOrderLineId)!;
        if (!canShipQuantity({
          lineQuantity: orderLine.quantity,
          alreadyShipped: orderLine.shippedQuantity,
          requested: line.quantity,
          orderTotalNgn: order.totalAmountNgn,
          allocatedNgn: order.allocatedAmountNgn,
          manualOverride: input.manualOverride,
        })) {
          throw new ApiError(422, "SHIPMENT_LIMIT_EXCEEDED");
        }
      }

      const skuIds = input.lines.map((line) => orderLineMap.get(line.salesOrderLineId)!.skuId);
      const products = await tx.product.findMany({ where: { tenantId: auth.tenantId, id: { in: skuIds } } });
      if (products.length !== new Set(skuIds).size) throw new ApiError(404, "NOT_FOUND");
      const productMap = new Map(products.map((product) => [product.id, product]));
      const shipmentDate = new Date();
      const number = await nextDocumentNumber(tx, auth.tenantId, DocumentKind.SHIPMENT, shipmentDate);
      const lines = input.lines.map((line) => {
        const orderLine = orderLineMap.get(line.salesOrderLineId)!;
        const product = productMap.get(orderLine.skuId)!;
        if (decimal(product.stockQuantity).lt(line.quantity)) throw new ApiError(422, "INSUFFICIENT_STOCK");
        const calculation = shipmentLineCalculation(line.quantity, orderLine.unitPriceNgn, order.orderRateNgnToCny, product.movingAverageCostCny);
        return {
          tenantId: auth.tenantId,
          salesOrderLineId: orderLine.id,
          skuId: product.id,
          quantity: line.quantity,
          unitPriceNgn: orderLine.unitPriceNgn,
          amountNgn: calculation.amountNgn.toFixed(2),
          unitCostCny: product.movingAverageCostCny,
          actualCostCny: calculation.actualCostCny.toFixed(2),
          actualRevenueCny: calculation.actualRevenueCny.toFixed(2),
          actualProfitCny: calculation.actualProfitCny.toFixed(2),
        };
      });
      const totalAmountNgn = lines.reduce((sum, line) => sum.plus(line.amountNgn), new Decimal(0));
      const actualRevenueCny = lines.reduce((sum, line) => sum.plus(line.actualRevenueCny), new Decimal(0));
      const actualCostCny = lines.reduce((sum, line) => sum.plus(line.actualCostCny), new Decimal(0));
      const created = await tx.shipment.create({
        data: {
          tenantId: auth.tenantId,
          number,
          salesOrderId: order.id,
          shipmentDate,
          status: DocumentStatus.SHIPPED,
          manualOverride: input.manualOverride,
          overrideReason: input.manualOverride ? input.overrideReason : null,
          customerName: order.customer.name,
          customerContact: order.customer.contact,
          customerPhone: order.customer.phone,
          customerAddress: order.customer.address,
          customerCountry: order.customer.country,
          totalAmountNgn: totalAmountNgn.toFixed(2),
          actualRevenueCny: actualRevenueCny.toFixed(2),
          actualCostCny: actualCostCny.toFixed(2),
          actualProfitCny: actualRevenueCny.minus(actualCostCny).toFixed(2),
          createdById: auth.user.id,
          lines: { create: lines },
        },
        include: { lines: true },
      });

      for (const line of created.lines) {
        const product = productMap.get(line.skuId)!;
        const newStock = decimal(product.stockQuantity).minus(line.quantity);
        await tx.product.update({
          where: { id: product.id, tenantId: auth.tenantId },
          data: { stockQuantity: newStock.toFixed(6) },
        });
        await tx.salesOrderLine.update({
          where: { id: line.salesOrderLineId, tenantId: auth.tenantId },
          data: { shippedQuantity: { increment: line.quantity } },
        });
        await tx.inventoryMovement.create({
          data: {
            tenantId: auth.tenantId,
            skuId: line.skuId,
            type: InventoryMovementType.SHIPMENT_OUT,
            quantity: line.quantity.negated(),
            unitCostCny: line.unitCostCny,
            balanceQuantity: newStock.toFixed(6),
            referenceType: ApprovalDocumentType.SHIPMENT,
            referenceId: created.id,
            occurredAt: shipmentDate,
          },
        });
      }
      const allLines = await tx.salesOrderLine.findMany({ where: { salesOrderId: order.id, tenantId: auth.tenantId } });
      const status = allLines.every((line) => decimal(line.shippedQuantity).gte(line.quantity))
        ? DocumentStatus.SHIPPED
        : DocumentStatus.PARTIALLY_SHIPPED;
      await tx.salesOrder.update({ where: { id: order.id, tenantId: auth.tenantId }, data: { status } });
      await createAutoApprovals(tx, auth.tenantId, ApprovalDocumentType.SHIPMENT, created.id, number);
      return tx.shipment.findUniqueOrThrow({ where: { id: created.id }, include });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return json(shipment, 201);
  } catch (error) {
    return errorResponse(error, request);
  }
}
