import { Prisma } from "@prisma/client";
import { ApiError } from "./errors";

export const DEFAULT_WAREHOUSE = {
  code: "MAIN",
  name: "Default warehouse",
  address: "Default warehouse",
  country: "Nigeria",
  active: true,
} as const;

export async function requireActiveWarehouse(
  tx: Prisma.TransactionClient,
  tenantId: string,
  warehouseId: string,
) {
  const warehouse = await tx.warehouse.findFirst({ where: { id: warehouseId, tenantId } });
  if (!warehouse) throw new ApiError(404, "NOT_FOUND");
  if (!warehouse.active) throw new ApiError(422, "INACTIVE_WAREHOUSE");
  return warehouse;
}
