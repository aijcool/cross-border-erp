import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireTenant } from "@/lib/auth";
import { json, positiveId } from "@/lib/http";
import { ApiError, errorResponse } from "@/lib/errors";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireTenant(Role.TENANT_ADMIN, Role.SALES, Role.WAREHOUSE, Role.FINANCE, Role.MANAGER);
    const id = positiveId((await context.params).id);
    const order = await prisma.salesOrder.findFirst({
      where: { id, tenantId: auth.tenantId },
      include: {
        customer: true,
        exchangeRate: true,
        lines: { include: { sku: true, shipmentLines: true } },
        allocations: { include: { receipt: true } },
        shipments: { include: { lines: true } },
      },
    });
    if (!order) throw new ApiError(404, "NOT_FOUND");
    return json(order);
  } catch (error) {
    return errorResponse(error, request);
  }
}
