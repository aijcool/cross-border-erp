import { Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireTenant } from "@/lib/auth";
import { body, json } from "@/lib/http";
import { errorResponse } from "@/lib/errors";
import { dateSchema, positiveRate } from "@/lib/validation";

const createSchema = z.object({
  effectiveDate: dateSchema,
  revision: z.number().int().min(1).default(1),
  rateNgnToCny: positiveRate,
});

export async function GET(request: Request) {
  try {
    const auth = await requireTenant(Role.TENANT_ADMIN, Role.SALES, Role.WAREHOUSE, Role.FINANCE, Role.MANAGER);
    return json(await prisma.exchangeRate.findMany({
      where: { tenantId: auth.tenantId },
      orderBy: [{ effectiveDate: "desc" }, { revision: "desc" }],
    }));
  } catch (error) {
    return errorResponse(error, request);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireTenant(Role.TENANT_ADMIN, Role.FINANCE, Role.MANAGER);
    const input = await body(request, createSchema);
    const rate = await prisma.$transaction((tx) => tx.exchangeRate.create({ data: { ...input, tenantId: auth.tenantId } }));
    return json(rate, 201);
  } catch (error) {
    return errorResponse(error, request);
  }
}
