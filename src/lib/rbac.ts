import { Role } from "@prisma/client";

export interface SecurityPrincipal {
  role: Role;
  tenantId: string | null;
  active: boolean;
  tenantActive: boolean;
}

export function isPrincipalActive(principal: SecurityPrincipal): boolean {
  return principal.active && (principal.role === Role.SUPER_ADMIN || principal.tenantActive);
}

export function hasValidTenantAssignment(role: Role, tenantId: string | null): boolean {
  return role === Role.SUPER_ADMIN ? tenantId === null : tenantId !== null;
}

export function canAccessTenant(principal: Pick<SecurityPrincipal, "role" | "tenantId">, targetTenantId: string): boolean {
  return principal.role !== Role.SUPER_ADMIN && principal.tenantId === targetTenantId;
}

export function canManageUsers(actor: Pick<SecurityPrincipal, "role" | "tenantId">, targetTenantId: string | null, targetRole: Role): boolean {
  if (actor.role === Role.SUPER_ADMIN) return hasValidTenantAssignment(targetRole, targetTenantId);
  if (actor.role !== Role.TENANT_ADMIN || !actor.tenantId) return false;
  return targetTenantId === actor.tenantId && targetRole !== Role.SUPER_ADMIN;
}

export function tenantWhere(tenantId: string): { tenantId: string } {
  if (!tenantId) throw new Error("tenantId is required");
  return { tenantId };
}
