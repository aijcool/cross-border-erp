import { Role, TenantStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { body, json, positiveId } from "@/lib/http";
import { errorResponse } from "@/lib/errors";
import { trimmed } from "@/lib/validation";

const patchSchema = z.object({
  name: trimmed.optional(),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80).optional(),
  status: z.nativeEnum(TenantStatus).optional(),
}).refine((value) => Object.keys(value).length > 0);

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await requireAuth(Role.SUPER_ADMIN);
    const id = positiveId((await context.params).id);
    const input = await body(request, patchSchema);
    const tenant = await prisma.$transaction((tx) => tx.tenant.update({ where: { id }, data: input }));
    return json(tenant);
  } catch (error) {
    return errorResponse(error, request);
  }
}
