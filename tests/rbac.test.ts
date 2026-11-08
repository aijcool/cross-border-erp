import test from "node:test";
import assert from "node:assert/strict";
import { Role } from "@prisma/client";
import { canAccessTenant, canManageUsers, hasValidTenantAssignment, isPrincipalActive, tenantWhere } from "../src/lib/rbac";

test("SUPER_ADMIN 无租户而其余角色必须有租户", () => {
  assert.equal(hasValidTenantAssignment(Role.SUPER_ADMIN, null), true);
  assert.equal(hasValidTenantAssignment(Role.SUPER_ADMIN, "tenant-a"), false);
  assert.equal(hasValidTenantAssignment(Role.SALES, null), false);
  assert.equal(hasValidTenantAssignment(Role.SALES, "tenant-a"), true);
});

test("业务租户隔离禁止 SUPER_ADMIN 默认读取和跨租户访问", () => {
  assert.equal(canAccessTenant({ role: Role.SUPER_ADMIN, tenantId: null }, "tenant-a"), false);
  assert.equal(canAccessTenant({ role: Role.SALES, tenantId: "tenant-a" }, "tenant-b"), false);
  assert.equal(canAccessTenant({ role: Role.SALES, tenantId: "tenant-a" }, "tenant-a"), true);
  assert.deepEqual(tenantWhere("tenant-a"), { tenantId: "tenant-a" });
  assert.throws(() => tenantWhere(""));
});

test("租户管理员只能管理本租户且不能创建超级管理员", () => {
  const admin = { role: Role.TENANT_ADMIN, tenantId: "tenant-a" };
  assert.equal(canManageUsers(admin, "tenant-a", Role.FINANCE), true);
  assert.equal(canManageUsers(admin, "tenant-b", Role.FINANCE), false);
  assert.equal(canManageUsers(admin, "tenant-a", Role.SUPER_ADMIN), false);
  assert.equal(canManageUsers({ role: Role.SALES, tenantId: "tenant-a" }, "tenant-a", Role.SALES), false);
  assert.equal(canManageUsers({ role: Role.SUPER_ADMIN, tenantId: null }, null, Role.SUPER_ADMIN), true);
});

test("停用用户或停用租户均不可通过活跃检查", () => {
  const base = { role: Role.SALES, tenantId: "tenant-a", active: true, tenantActive: true };
  assert.equal(isPrincipalActive(base), true);
  assert.equal(isPrincipalActive({ ...base, active: false }), false);
  assert.equal(isPrincipalActive({ ...base, tenantActive: false }), false);
});
