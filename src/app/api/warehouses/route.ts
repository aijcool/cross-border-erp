import { Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireTenant } from "@/lib/auth";
import { body, json } from "@/lib/http";
import { ApiError, errorResponse } from "@/lib/errors";
import { trimmed } from "@/lib/validation";

const roles = [Role.TENANT_ADMIN, Role.SALES, Role.WAREHOUSE, Role.FINANCE, Role.MANAGER] as const;
const createSchema = z.object({
  code: trimmed,
  name: trimmed,
  address: trimmed,
  country: trimmed.default("Nigeria"),
  active: z.boolean().default(true),
});
const include = { warehouseStocks: true } satisfies Prisma.WarehouseInclude;

export async function GET(request: Request) {
  try {
    const auth = await requireTenant(...roles);
    return json(await prisma.warehouse.findMany({
      where: { tenantId: auth.tenantId },
      include,
      orderBy: { code: "asc" },
    }));
  } catch (error) {
    return errorResponse(error, request);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireTenant(Role.TENANT_ADMIN, Role.WAREHOUSE);
    const input = await body(request, createSchema);
    const warehouse = await prisma.$transaction(async (tx) => {
      if (!input.active) {
        const activeCount = await tx.warehouse.count({ where: { tenantId: auth.tenantId, active: true } });
        if (activeCount === 0) throw new ApiError(422, "LAST_ACTIVE_WAREHOUSE");
      }
      return tx.warehouse.create({
        data: { ...input, tenantId: auth.tenantId },
        include,
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return json(warehouse, 201);
  } catch (error) {
    return errorResponse(error, request);
  }
}
