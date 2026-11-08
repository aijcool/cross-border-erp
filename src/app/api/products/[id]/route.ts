import { Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireTenant } from "@/lib/auth";
import { body, json, positiveId } from "@/lib/http";
import { ApiError, errorResponse } from "@/lib/errors";
import { trimmed } from "@/lib/validation";

const patchSchema = z.object({
  code: trimmed.optional(), name: trimmed.optional(), spec: trimmed.optional(),
  packaging: trimmed.optional(), color: trimmed.optional(), unit: trimmed.optional(),
  active: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0);

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireTenant(Role.TENANT_ADMIN, Role.WAREHOUSE, Role.MANAGER);
    const id = positiveId((await context.params).id);
    const input = await body(request, patchSchema);
    const product = await prisma.$transaction(async (tx) => {
      const current = await tx.product.findFirst({ where: { id, tenantId: auth.tenantId }, select: { id: true } });
      if (!current) throw new ApiError(404, "NOT_FOUND");
      return tx.product.update({ where: { id }, data: input });
    });
    return json(product);
  } catch (error) {
    return errorResponse(error, request);
  }
}
