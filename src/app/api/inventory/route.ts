import { Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireTenant } from "@/lib/auth";
import { json } from "@/lib/http";
import { errorResponse } from "@/lib/errors";

export async function GET(request: Request) {
  try {
    const auth = await requireTenant(Role.TENANT_ADMIN, Role.SALES, Role.WAREHOUSE, Role.FINANCE, Role.MANAGER);
    const params = new URL(request.url).searchParams;
    const skuId = params.get("skuId");
    if (skuId) z.string().uuid().parse(skuId);
    const search = params.get("search")?.trim();
    const where: Prisma.ProductWhereInput = {
      tenantId: auth.tenantId,
      ...(skuId ? { id: skuId } : {}),
      ...(search ? { OR: [{ code: { contains: search, mode: "insensitive" } }, { name: { contains: search, mode: "insensitive" } }] } : {}),
    };
    return json(await prisma.product.findMany({
      where,
      include: {
        inventoryEntries: { orderBy: { occurredAt: "desc" }, take: 50 },
      },
      orderBy: { code: "asc" },
    }));
  } catch (error) {
    return errorResponse(error, request);
  }
}
