import { Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireTenant } from "@/lib/auth";
import { body, json, positiveId } from "@/lib/http";
import { ApiError, errorResponse } from "@/lib/errors";
import { trimmed } from "@/lib/validation";

const patchSchema = z.object({
  code: trimmed.optional(),
  name: trimmed.optional(),
  address: trimmed.optional(),
  country: trimmed.optional(),
  active: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0);
const include = { warehouseStocks: true } satisfies Prisma.WarehouseInclude;

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireTenant(Role.TENANT_ADMIN, Role.WAREHOUSE);
    const id = positiveId((await context.params).id);
    const input = await body(request, patchSchema);
    const warehouse = await prisma.$transaction(async (tx) => {
      const current = await tx.warehouse.findFirst({ where: { id, tenantId: auth.tenantId } });
      if (!current) throw new ApiError(404, "NOT_FOUND");

      if (input.active === false && current.active) {
        const nonZeroStock = await tx.warehouseStock.findFirst({
          where: { tenantId: auth.tenantId, warehouseId: id, stockQuantity: { not: 0 } },
          select: { id: true },
        });
        if (nonZeroStock) throw new ApiError(422, "WAREHOUSE_HAS_STOCK");

        const otherActiveCount = await tx.warehouse.count({
          where: { tenantId: auth.tenantId, active: true, id: { not: id } },
        });
        if (otherActiveCount === 0) throw new ApiError(422, "LAST_ACTIVE_WAREHOUSE");
      }

      return tx.warehouse.update({ where: { id, tenantId: auth.tenantId }, data: input, include });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return json(warehouse);
  } catch (error) {
    return errorResponse(error, request);
  }
}
