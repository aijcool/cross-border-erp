import type { Role } from "./types";

export type TenantPage = "dashboard" | "products" | "warehouses" | "customers" | "purchases" | "sales-orders" | "receipts" | "shipments" | "inventory" | "exchange-rates" | "approvals" | "users" | "docs";

const tenantRoles: Role[] = ["TENANT_ADMIN", "SALES", "WAREHOUSE", "FINANCE", "MANAGER"];
const managerReadonly: Role[] = ["TENANT_ADMIN", "MANAGER"];

export const pageRoles: Record<TenantPage, Role[]> = {
  dashboard: tenantRoles,
  products: ["TENANT_ADMIN", "WAREHOUSE", "MANAGER"],
  warehouses: ["TENANT_ADMIN", "WAREHOUSE", "MANAGER"],
  customers: ["TENANT_ADMIN", "SALES", "MANAGER"],
  purchases: ["TENANT_ADMIN", "WAREHOUSE", "MANAGER"],
  "sales-orders": ["TENANT_ADMIN", "SALES", "MANAGER"],
  receipts: ["TENANT_ADMIN", "FINANCE", "MANAGER"],
  shipments: ["TENANT_ADMIN", "WAREHOUSE", "FINANCE", "MANAGER"],
  inventory: ["TENANT_ADMIN", "WAREHOUSE", "MANAGER"],
  "exchange-rates": ["TENANT_ADMIN", "FINANCE", "MANAGER"],
  approvals: ["TENANT_ADMIN", "FINANCE", "MANAGER"],
  users: ["TENANT_ADMIN"],
  docs: tenantRoles,
};

export const actionRoles = {
  products: ["TENANT_ADMIN", "WAREHOUSE"] as Role[],
  warehouses: ["TENANT_ADMIN", "WAREHOUSE"] as Role[],
  customers: ["TENANT_ADMIN", "SALES"] as Role[],
  purchases: ["TENANT_ADMIN", "WAREHOUSE"] as Role[],
  orders: ["TENANT_ADMIN", "SALES"] as Role[],
  receipts: ["TENANT_ADMIN", "FINANCE"] as Role[],
  shipments: ["TENANT_ADMIN", "WAREHOUSE", "FINANCE"] as Role[],
  exchangeRates: ["TENANT_ADMIN", "FINANCE"] as Role[],
  users: ["TENANT_ADMIN", "SUPER_ADMIN"] as Role[],
};

export function can(role: Role, roles: Role[]) {
  return roles.includes(role);
}

export function isManagerReadonly(role: Role) {
  return managerReadonly.includes(role) && role === "MANAGER";
}
