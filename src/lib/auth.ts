import { cookies } from "next/headers";
import { Role, TenantStatus } from "@prisma/client";
import { prisma } from "./prisma";
import { ApiError } from "./errors";
import { SESSION_COOKIE, verifySession } from "./session";

export interface AuthContext {
  user: {
    id: string;
    email: string;
    name: string;
    role: Role;
    tenantId: string | null;
    active: boolean;
  };
  tenantId: string | null;
  role: Role;
}

export async function optionalAuth(): Promise<AuthContext | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const claims = await verifySession(token);
  if (!claims) return null;

  const user = await prisma.user.findUnique({
    where: { id: claims.userId },
    select: {
      id: true, email: true, name: true, role: true, tenantId: true, active: true,
      tenant: { select: { status: true } },
    },
  });
  if (!user || !user.active) return null;
  if (user.role !== Role.SUPER_ADMIN && (!user.tenantId || user.tenant?.status !== TenantStatus.ACTIVE)) return null;
  if (user.role === Role.SUPER_ADMIN && user.tenantId !== null) return null;

  return {
    user: {
      id: user.id, email: user.email, name: user.name, role: user.role,
      tenantId: user.tenantId, active: user.active,
    },
    tenantId: user.tenantId,
    role: user.role,
  };
}

export async function requireAuth(...roles: Role[]): Promise<AuthContext> {
  const auth = await optionalAuth();
  if (!auth) throw new ApiError(401, "UNAUTHORIZED");
  if (roles.length > 0 && !roles.includes(auth.role)) throw new ApiError(403, "FORBIDDEN");
  return auth;
}

export async function requireTenant(...roles: Role[]): Promise<AuthContext & { tenantId: string }> {
  const auth = await requireAuth(...roles);
  if (!auth.tenantId || auth.role === Role.SUPER_ADMIN) throw new ApiError(403, "TENANT_REQUIRED");
  return { ...auth, tenantId: auth.tenantId };
}
