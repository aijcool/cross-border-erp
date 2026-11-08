import { DocumentKind, Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireTenant } from "@/lib/auth";
import { body, json } from "@/lib/http";
import { ApiError, errorResponse } from "@/lib/errors";
import { dateSchema, positiveMoney } from "@/lib/validation";
import { resolveExchangeRate } from "@/lib/exchange-rates";
import { nextDocumentNumber } from "@/lib/documents";

const createSchema = z.object({
  customerId: z.string().uuid(),
  receiptDate: dateSchema,
  amountNgn: positiveMoney,
});
const include = {
  customer: true,
  exchangeRate: true,
  allocations: { include: { salesOrder: { select: { id: true, number: true } } } },
} satisfies Prisma.ReceiptInclude;

export async function GET(request: Request) {
  try {
    const auth = await requireTenant(Role.TENANT_ADMIN, Role.SALES, Role.FINANCE, Role.MANAGER);
    return json(await prisma.receipt.findMany({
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
    const auth = await requireTenant(Role.TENANT_ADMIN, Role.FINANCE, Role.MANAGER);
    const input = await body(request, createSchema);
    const receipt = await prisma.$transaction(async (tx) => {
      const customer = await tx.customer.findFirst({ where: { id: input.customerId, tenantId: auth.tenantId } });
      if (!customer) throw new ApiError(404, "NOT_FOUND");
      if (!customer.active) throw new ApiError(422, "INACTIVE_RECORD");
      const rate = await resolveExchangeRate(tx, auth.tenantId, input.receiptDate);
      const number = await nextDocumentNumber(tx, auth.tenantId, DocumentKind.RECEIPT, input.receiptDate);
      const created = await tx.receipt.create({
        data: {
          tenantId: auth.tenantId,
          number,
          customerId: customer.id,
          receiptDate: input.receiptDate,
          exchangeRateId: rate.id,
          receiptRateNgnToCny: rate.rateNgnToCny,
          amountNgn: input.amountNgn,
          createdById: auth.user.id,
        },
      });
      return tx.receipt.findUniqueOrThrow({ where: { id: created.id }, include });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return json(receipt, 201);
  } catch (error) {
    return errorResponse(error, request);
  }
}
