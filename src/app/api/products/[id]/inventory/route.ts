import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireTenant } from "@/lib/auth";
import { json, positiveId } from "@/lib/http";
import { ApiError, errorResponse } from "@/lib/errors";
import { decimal, money } from "@/lib/finance";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireTenant(Role.TENANT_ADMIN, Role.SALES, Role.WAREHOUSE, Role.FINANCE, Role.MANAGER);
    const id = positiveId((await context.params).id);
    const product = await prisma.product.findFirst({ where: { id, tenantId: auth.tenantId } });
    if (!product) throw new ApiError(404, "NOT_FOUND");

    const [warehouses, stocks, movements] = await Promise.all([
      prisma.warehouse.findMany({ where: { tenantId: auth.tenantId, active: true }, orderBy: { code: "asc" } }),
      prisma.warehouseStock.findMany({ where: { tenantId: auth.tenantId, skuId: id } }),
      prisma.inventoryMovement.findMany({
        where: { tenantId: auth.tenantId, skuId: id },
        include: { warehouse: true },
        orderBy: [{ occurredAt: "desc" }, { createdAt: "desc" }],
        take: 100,
      }),
    ]);
    const stockMap = new Map(stocks.map((stock) => [stock.warehouseId, stock]));

    return json({
      product,
      warehouses: warehouses.map((warehouse) => {
        const stock = stockMap.get(warehouse.id);
        const stockQuantity = decimal(stock?.stockQuantity ?? 0);
        const movingAverageCostCny = decimal(stock?.movingAverageCostCny ?? 0);
        return {
          warehouse,
          stockQuantity: stockQuantity.toFixed(6),
          movingAverageCostCny: movingAverageCostCny.toFixed(6),
          stockValueCny: money(stockQuantity.times(movingAverageCostCny)).toFixed(2),
        };
      }),
      movements,
    });
  } catch (error) {
    return errorResponse(error, request);
  }
}
