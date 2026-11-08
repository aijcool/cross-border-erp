import Decimal from "decimal.js";
import { ApprovalDocumentType, DocumentKind, Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireTenant } from "@/lib/auth";
import { body, json } from "@/lib/http";
import { ApiError, errorResponse } from "@/lib/errors";
import { dateSchema, positiveMoney, positiveQuantity } from "@/lib/validation";
import { salesLineCalculation } from "@/lib/finance";
import { resolveExchangeRate } from "@/lib/exchange-rates";
import { createAutoApprovals, nextDocumentNumber } from "@/lib/documents";

const createSchema = z.object({
  customerId: z.string().uuid(),
  orderDate: dateSchema,
  lines: z.array(z.object({ skuId: z.string().uuid(), quantity: positiveQuantity, unitPriceNgn: positiveMoney })).min(1).max(200),
});
const transactionOptions = { isolationLevel: Prisma.TransactionIsolationLevel.Serializable } as const;
const orderInclude = {
  customer: true,
  exchangeRate: true,
  lines: { include: { sku: { select: { id: true, code: true, name: true, unit: true } } } },
  allocations: true,
} satisfies Prisma.SalesOrderInclude;

export async function GET(request: Request) {
  try {
    const auth = await requireTenant(Role.TENANT_ADMIN, Role.SALES, Role.WAREHOUSE, Role.FINANCE, Role.MANAGER);
    return json(await prisma.salesOrder.findMany({
      where: { tenantId: auth.tenantId },
      include: orderInclude,
      orderBy: { createdAt: "desc" },
    }));
  } catch (error) {
    return errorResponse(error, request);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireTenant(Role.TENANT_ADMIN, Role.SALES, Role.MANAGER);
    const input = await body(request, createSchema);
    if (new Set(input.lines.map((line) => line.skuId)).size !== input.lines.length) {
      throw new ApiError(400, "SAME_SKU_DUPLICATED");
    }

    const order = await prisma.$transaction(async (tx) => {
      const customer = await tx.customer.findFirst({ where: { id: input.customerId, tenantId: auth.tenantId } });
      if (!customer) throw new ApiError(404, "NOT_FOUND");
      if (!customer.active) throw new ApiError(422, "INACTIVE_RECORD");
      const products = await tx.product.findMany({
        where: { tenantId: auth.tenantId, id: { in: input.lines.map((line) => line.skuId) } },
      });
      if (products.length !== input.lines.length) throw new ApiError(404, "NOT_FOUND");
      if (products.some((product) => !product.active)) throw new ApiError(422, "INACTIVE_RECORD");
      const productMap = new Map(products.map((product) => [product.id, product]));
      const rate = await resolveExchangeRate(tx, auth.tenantId, input.orderDate);
      const number = await nextDocumentNumber(tx, auth.tenantId, DocumentKind.SALES_ORDER, input.orderDate);
      const lines = input.lines.map((line) => {
        const product = productMap.get(line.skuId)!;
        const calculation = salesLineCalculation(line.quantity, line.unitPriceNgn, rate.rateNgnToCny, product.movingAverageCostCny);
        return {
          tenantId: auth.tenantId,
          skuId: line.skuId,
          quantity: line.quantity,
          unitPriceNgn: line.unitPriceNgn,
          lineAmountNgn: calculation.amountNgn.toFixed(2),
          costSnapshotCny: product.movingAverageCostCny,
          estimatedCostCny: calculation.estimatedCostCny.toFixed(2),
          revenueCny: calculation.revenueCny.toFixed(2),
          estimatedProfitCny: calculation.estimatedProfitCny.toFixed(2),
        };
      });
      const totalAmountNgn = lines.reduce((sum, line) => sum.plus(line.lineAmountNgn), new Decimal(0));
      const revenueCny = lines.reduce((sum, line) => sum.plus(line.revenueCny), new Decimal(0));
      const estimatedCostCny = lines.reduce((sum, line) => sum.plus(line.estimatedCostCny), new Decimal(0));
      const created = await tx.salesOrder.create({
        data: {
          tenantId: auth.tenantId,
          number,
          customerId: customer.id,
          orderDate: input.orderDate,
          exchangeRateId: rate.id,
          orderRateNgnToCny: rate.rateNgnToCny,
          totalAmountNgn: totalAmountNgn.toFixed(2),
          revenueCny: revenueCny.toFixed(2),
          estimatedCostCny: estimatedCostCny.toFixed(2),
          estimatedProfitCny: revenueCny.minus(estimatedCostCny).toFixed(2),
          createdById: auth.user.id,
          lines: { create: lines },
        },
      });
      await createAutoApprovals(tx, auth.tenantId, ApprovalDocumentType.SALES_ORDER, created.id, number);
      return tx.salesOrder.findUniqueOrThrow({ where: { id: created.id }, include: orderInclude });
    }, transactionOptions);
    return json(order, 201);
  } catch (error) {
    return errorResponse(error, request);
  }
}
