import Decimal from "decimal.js";
import { Prisma, ReceiptStatus, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireTenant } from "@/lib/auth";
import { body, json, positiveId } from "@/lib/http";
import { ApiError, errorResponse } from "@/lib/errors";
import { positiveMoney } from "@/lib/validation";
import { allocationCalculation, availableOrderBalance, availableReceiptBalance } from "@/lib/finance";

const schema = z.object({
  allocations: z.array(z.object({ salesOrderId: z.string().uuid(), amountNgn: positiveMoney })).min(1).max(200),
});

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireTenant(Role.TENANT_ADMIN, Role.FINANCE, Role.MANAGER);
    const receiptId = positiveId((await context.params).id);
    const input = await body(request, schema);
    if (new Set(input.allocations.map((item) => item.salesOrderId)).size !== input.allocations.length) {
      throw new ApiError(400, "VALIDATION_ERROR");
    }

    const result = await prisma.$transaction(async (tx) => {
      const receipt = await tx.receipt.findFirst({ where: { id: receiptId, tenantId: auth.tenantId } });
      if (!receipt) throw new ApiError(404, "NOT_FOUND");
      const orders = await tx.salesOrder.findMany({
        where: { tenantId: auth.tenantId, id: { in: input.allocations.map((item) => item.salesOrderId) } },
      });
      if (orders.length !== input.allocations.length) throw new ApiError(404, "NOT_FOUND");
      const orderMap = new Map(orders.map((order) => [order.id, order]));
      if (orders.some((order) => order.customerId !== receipt.customerId)) {
        throw new ApiError(422, "CUSTOMER_MISMATCH");
      }

      const requestedTotal = input.allocations.reduce((sum, item) => sum.plus(item.amountNgn), new Decimal(0));
      const receiptBalance = availableReceiptBalance(receipt.amountNgn, receipt.allocatedAmountNgn);
      if (requestedTotal.gt(receiptBalance)) throw new ApiError(422, "ALLOCATION_EXCEEDS_RECEIPT");

      const data = input.allocations.map((item) => {
        const order = orderMap.get(item.salesOrderId)!;
        const orderBalance = availableOrderBalance(order.totalAmountNgn, order.allocatedAmountNgn);
        if (decimalValue(item.amountNgn).gt(orderBalance)) throw new ApiError(422, "ALLOCATION_EXCEEDS_ORDER");
        const calculation = allocationCalculation(item.amountNgn, receipt.receiptRateNgnToCny, order.orderRateNgnToCny);
        return {
          tenantId: auth.tenantId,
          receiptId: receipt.id,
          salesOrderId: order.id,
          amountNgn: item.amountNgn,
          amountCnyAtReceipt: calculation.amountCnyAtReceipt.toFixed(2),
          amountCnyAtOrder: calculation.amountCnyAtOrder.toFixed(2),
          exchangeGainLossCny: calculation.exchangeGainLossCny.toFixed(2),
        };
      });
      await tx.allocation.createMany({ data });
      for (const item of input.allocations) {
        await tx.salesOrder.update({
          where: { id: item.salesOrderId, tenantId: auth.tenantId },
          data: { allocatedAmountNgn: { increment: item.amountNgn } },
        });
      }
      const allocatedAmountNgn = decimalValue(receipt.allocatedAmountNgn).plus(requestedTotal);
      const status = allocatedAmountNgn.eq(receipt.amountNgn)
        ? ReceiptStatus.FULLY_ALLOCATED
        : ReceiptStatus.PARTIALLY_ALLOCATED;
      await tx.receipt.update({
        where: { id: receipt.id, tenantId: auth.tenantId },
        data: { allocatedAmountNgn: allocatedAmountNgn.toFixed(2), status },
      });
      return tx.receipt.findUniqueOrThrow({
        where: { id: receipt.id },
        include: {
          customer: true,
          allocations: { include: { salesOrder: { select: { id: true, number: true } } }, orderBy: { createdAt: "asc" } },
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return json(result, 201);
  } catch (error) {
    return errorResponse(error, request);
  }
}

function decimalValue(value: Decimal.Value): Decimal {
  return new Decimal(value);
}
