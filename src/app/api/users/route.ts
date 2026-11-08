import { Prisma, Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { body, json } from "@/lib/http";
import { ApiError, errorResponse } from "@/lib/errors";
import { canManageUsers, hasValidTenantAssignment } from "@/lib/rbac";
import { trimmed } from "@/lib/validation";

const safeUser = {
  id: true, tenantId: true, email: true, name: true, role: true, active: true, createdAt: true, updatedAt: true,
} satisfies Prisma.UserSelect;

const createSchema = z.object({
  email: z.string().trim().email().max(320).transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(200),
  name: trimmed,
  role: z.nativeEnum(Role),
  tenantId: z.string().uuid().nullable().optional(),
  active: z.boolean().default(true),
});

export async function GET(request: Request) {
  try {
    const auth = await requireAuth(Role.SUPER_ADMIN, Role.TENANT_ADMIN);
    const requestedTenant = new URL(request.url).searchParams.get("tenantId");
    if (requestedTenant) z.string().uuid().parse(requestedTenant);
    const where: Prisma.UserWhereInput = auth.role === Role.TENANT_ADMIN
      ? { tenantId: auth.tenantId! }
      : requestedTenant ? { tenantId: requestedTenant } : {};
    return json(await prisma.user.findMany({ where, select: safeUser, orderBy: { createdAt: "desc" } }));
  } catch (error) {
    return errorResponse(error, request);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAuth(Role.SUPER_ADMIN, Role.TENANT_ADMIN);
    const input = await body(request, createSchema);
    const targetTenantId = auth.role === Role.TENANT_ADMIN ? auth.tenantId : input.tenantId ?? null;
    if (!canManageUsers(auth, targetTenantId, input.role) || !hasValidTenantAssignment(input.role, targetTenantId)) {
      throw new ApiError(403, "FORBIDDEN");
    }
    const passwordHash = await bcrypt.hash(input.password, 12);
    const user = await prisma.$transaction(async (tx) => {
      if (targetTenantId) {
        const tenant = await tx.tenant.findUnique({ where: { id: targetTenantId }, select: { id: true } });
        if (!tenant) throw new ApiError(404, "NOT_FOUND");
      }
      return tx.user.create({
        data: {
          email: input.email, passwordHash, name: input.name, role: input.role,
          tenantId: targetTenantId, active: input.active,
        },
        select: safeUser,
      });
    });
    return json(user, 201);
  } catch (error) {
    return errorResponse(error, request);
  }
}
