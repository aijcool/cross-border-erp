import Decimal from "decimal.js";
import { ApprovalDocumentType, DocumentKind, InventoryMovementType, Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireTenant } from "@/lib/auth";
import { body, json } from "@/lib/http";
import { ApiError, errorResponse } from "@/lib/errors";
import { dateSchema, positiveQuantity, trimmed } from "@/lib/validation";
import { decimal, movingAverageCost, purchaseLineTotal } from "@/lib/finance";
import { createAutoApprovals, nextDocumentNumber } from "@/lib/documents";
import { requireActiveWarehouse } from "@/lib/warehouses";

const createSchema = z.object({
  warehouseId: z.string().uuid(),
  supplier: trimmed,
  receiptDate: dateSchema,
  lines: z.array(z.object({ skuId: z.string().uuid(), quantity: positiveQuantity, unitCostCny: positiveQuantity })).min(1).max(200),
});
const transactionOptions = { isolationLevel: Prisma.TransactionIsolationLevel.Serializable } as const;
const include = {
  warehouse: true,
  lines: { include: { sku: { select: { id: true, code: true, name: true, unit: true } } } },
} satisfies Prisma.PurchaseInclude;

export async function GET(request: Request) {
  try {
    const auth = await requireTenant(Role.TENANT_ADMIN, Role.WAREHOUSE, Role.FINANCE, Role.MANAGER);
    return json(await prisma.purchase.findMany({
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
    const auth = await requireTenant(Role.TENANT_ADMIN, Role.WAREHOUSE, Role.MANAGER);
    const input = await body(request, createSchema);
    if (new Set(input.lines.map((line) => line.skuId)).size !== input.lines.length) {
      throw new ApiError(400, "SAME_SKU_DUPLICATED");
    }

    const purchase = await prisma.$transaction(async (tx) => {
      await requireActiveWarehouse(tx, auth.tenantId, input.warehouseId);
      const products = await tx.product.findMany({
        where: { tenantId: auth.tenantId, id: { in: input.lines.map((line) => line.skuId) } },
      });
      if (products.length !== input.lines.length) throw new ApiError(404, "NOT_FOUND");
      if (products.some((product) => !product.active)) throw new ApiError(422, "INACTIVE_RECORD");
      const productMap = new Map(products.map((product) => [product.id, product]));
      const number = await nextDocumentNumber(tx, auth.tenantId, DocumentKind.PURCHASE, input.receiptDate);
      const lineData = input.lines.map((line) => ({
        tenantId: auth.tenantId,
        skuId: line.skuId,
        quantity: line.quantity,
        unitCostCny: line.unitCostCny,
        lineTotalCny: purchaseLineTotal(line.quantity, line.unitCostCny).toFixed(2),
      }));
      const totalAmountCny = lineData.reduce((sum, line) => sum.plus(line.lineTotalCny), new Decimal(0));
      const totalQuantity = input.lines.reduce((sum, line) => sum.plus(line.quantity), new Decimal(0));
      const created = await tx.purchase.create({
        data: {
          tenantId: auth.tenantId,
          warehouseId: input.warehouseId,
          number,
          supplier: input.supplier,
          receiptDate: input.receiptDate,
          totalQuantity: totalQuantity.toFixed(6),
          totalAmountCny: totalAmountCny.toFixed(2),
          createdById: auth.user.id,
          lines: { create: lineData },
        },
        include: { lines: true },
      });

      for (const line of created.lines) {
        const product = productMap.get(line.skuId)!;
        const warehouseStock = await tx.warehouseStock.findUnique({
          where: {
            tenantId_warehouseId_skuId: {
              tenantId: auth.tenantId,
              warehouseId: input.warehouseId,
              skuId: product.id,
            },
          },
        });
        const newWarehouseStock = decimal(warehouseStock?.stockQuantity ?? 0).plus(line.quantity);
        const newWarehouseCost = movingAverageCost(
          warehouseStock?.stockQuantity ?? 0,
          warehouseStock?.movingAverageCostCny ?? 0,
          line.quantity,
          line.unitCostCny,
        );
        const newStock = decimal(product.stockQuantity).plus(line.quantity);
        const newCost = movingAverageCost(product.stockQuantity, product.movingAverageCostCny, line.quantity, line.unitCostCny);
        await tx.warehouseStock.upsert({
          where: {
            tenantId_warehouseId_skuId: {
              tenantId: auth.tenantId,
              warehouseId: input.warehouseId,
              skuId: product.id,
            },
          },
          update: {
            stockQuantity: newWarehouseStock.toFixed(6),
            movingAverageCostCny: newWarehouseCost.toFixed(6),
          },
          create: {
            tenantId: auth.tenantId,
            warehouseId: input.warehouseId,
            skuId: product.id,
            stockQuantity: newWarehouseStock.toFixed(6),
            movingAverageCostCny: newWarehouseCost.toFixed(6),
          },
        });
        await tx.product.update({
          where: { id: product.id, tenantId: auth.tenantId },
          data: { stockQuantity: newStock.toFixed(6), movingAverageCostCny: newCost.toFixed(6) },
        });
        await tx.inventoryMovement.create({
          data: {
            tenantId: auth.tenantId,
            warehouseId: input.warehouseId,
            skuId: product.id,
            type: InventoryMovementType.PURCHASE_IN,
            quantity: line.quantity,
            unitCostCny: line.unitCostCny,
            balanceQuantity: newWarehouseStock.toFixed(6),
            referenceType: ApprovalDocumentType.PURCHASE,
            referenceId: created.id,
            occurredAt: input.receiptDate,
          },
        });
      }
      await createAutoApprovals(tx, auth.tenantId, ApprovalDocumentType.PURCHASE, created.id, number);
      return tx.purchase.findUniqueOrThrow({ where: { id: created.id }, include });
    }, transactionOptions);
    return json(purchase, 201);
  } catch (error) {
    return errorResponse(error, request);
  }
}
