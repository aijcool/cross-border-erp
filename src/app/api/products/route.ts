import { Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireTenant } from "@/lib/auth";
import { body, json } from "@/lib/http";
import { errorResponse } from "@/lib/errors";
import { trimmed } from "@/lib/validation";

const roles = [Role.TENANT_ADMIN, Role.SALES, Role.WAREHOUSE, Role.FINANCE, Role.MANAGER] as const;
const createSchema = z.object({
  code: trimmed,
  name: trimmed,
  spec: trimmed,
  packaging: trimmed,
  color: trimmed,
  unit: trimmed,
  active: z.boolean().default(true),
});

export async function GET(request: Request) {
  try {
    const auth = await requireTenant(...roles);
    const search = new URL(request.url).searchParams.get("search")?.trim();
    const where: Prisma.ProductWhereInput = {
      tenantId: auth.tenantId,
      ...(search ? { OR: [{ code: { contains: search, mode: "insensitive" } }, { name: { contains: search, mode: "insensitive" } }] } : {}),
    };
    return json(await prisma.product.findMany({ where, orderBy: { code: "asc" } }));
  } catch (error) {
    return errorResponse(error, request);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireTenant(Role.TENANT_ADMIN, Role.WAREHOUSE, Role.MANAGER);
    const input = await body(request, createSchema);
    const product = await prisma.$transaction((tx) => tx.product.create({ data: { ...input, tenantId: auth.tenantId } }));
    return json(product, 201);
  } catch (error) {
    return errorResponse(error, request);
  }
}
