import { Prisma } from "@prisma/client";
import { ApiError } from "./errors";

export async function resolveExchangeRate(tx: Prisma.TransactionClient, tenantId: string, businessDate: Date) {
  const rate = await tx.exchangeRate.findFirst({
    where: { tenantId, effectiveDate: { lte: businessDate } },
    orderBy: [{ effectiveDate: "desc" }, { revision: "desc" }],
  });
  if (!rate) throw new ApiError(422, "EXCHANGE_RATE_NOT_FOUND");
  return rate;
}
