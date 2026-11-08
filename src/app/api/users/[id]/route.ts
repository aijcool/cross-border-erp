import { Prisma, Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { body, json, positiveId } from "@/lib/http";
import { ApiError, errorResponse } from "@/lib/errors";
import { canManageUsers, hasValidTenantAssignment } from "@/lib/rbac";
import { trimmed } from "@/lib/validation";

const safeUser = {
  id: true, tenantId: true, email: true, name: true, role: true, active: true, createdAt: true, updatedAt: true,
} satisfies Prisma.UserSelect;

const patchSchema = z.object({
  name: trimmed.optional(),
  role: z.nativeEnum(Role).optional(),
  tenantId: z.string().uuid().nullable().optional(),
  active: z.boolean().optional(),
  password: z.string().min(8).max(200).optional(),
}).refine((value) => Object.keys(value).length > 0);

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireAuth(Role.SUPER_ADMIN, Role.TENANT_ADMIN);
    const id = positiveId((await context.params).id);
    const input = await body(request, patchSchema);
    const user = await prisma.$transaction(async (tx) => {
      const current = await tx.user.findUnique({ where: { id } });
      if (!current) throw new ApiError(404, "NOT_FOUND");
      if (auth.role === Role.TENANT_ADMIN && (current.tenantId !== auth.tenantId || current.role === Role.SUPER_ADMIN)) {
        throw new ApiError(404, "NOT_FOUND");
      }
      const role = input.role ?? current.role;
      const tenantId = auth.role === Role.TENANT_ADMIN ? auth.tenantId : input.tenantId === undefined ? current.tenantId : input.tenantId;
      if (!canManageUsers(auth, tenantId, role) || !hasValidTenantAssignment(role, tenantId)) {
        throw new ApiError(403, "FORBIDDEN");
      }
      if (tenantId) {
        const tenant = await tx.tenant.findUnique({ where: { id: tenantId }, select: { id: true } });
        if (!tenant) throw new ApiError(404, "NOT_FOUND");
      }
      return tx.user.update({
        where: { id },
        data: {
          name: input.name,
          role,
          tenantId,
          active: input.active,
          ...(input.password ? { passwordHash: await bcrypt.hash(input.password, 12) } : {}),
        },
        select: safeUser,
      });
    });
    return json(user);
  } catch (error) {
    return errorResponse(error, request);
  }
}
