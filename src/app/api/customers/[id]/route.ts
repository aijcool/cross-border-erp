import { Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireTenant } from "@/lib/auth";
import { body, json, positiveId } from "@/lib/http";
import { ApiError, errorResponse } from "@/lib/errors";
import { nonNegativeMoney, trimmed } from "@/lib/validation";

const patchSchema = z.object({
  name: trimmed.optional(), contact: trimmed.optional(), phone: trimmed.optional(),
  address: trimmed.optional(), country: trimmed.optional(), creditLimit: nonNegativeMoney.optional(),
  creditDays: z.number().int().min(0).max(3650).optional(), active: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0);

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireTenant(Role.TENANT_ADMIN, Role.SALES, Role.MANAGER);
    const id = positiveId((await context.params).id);
    const input = await body(request, patchSchema);
    const customer = await prisma.$transaction(async (tx) => {
      const current = await tx.customer.findFirst({ where: { id, tenantId: auth.tenantId }, select: { id: true } });
      if (!current) throw new ApiError(404, "NOT_FOUND");
      return tx.customer.update({ where: { id }, data: input });
    });
    return json(customer);
  } catch (error) {
    return errorResponse(error, request);
  }
}
