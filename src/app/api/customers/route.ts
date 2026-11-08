import { Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireTenant } from "@/lib/auth";
import { body, json } from "@/lib/http";
import { errorResponse } from "@/lib/errors";
import { nonNegativeMoney, trimmed } from "@/lib/validation";

const createSchema = z.object({
  name: trimmed,
  contact: trimmed,
  phone: trimmed,
  address: trimmed,
  country: trimmed,
  creditLimit: nonNegativeMoney.default(0),
  creditDays: z.number().int().min(0).max(3650).default(0),
  active: z.boolean().default(true),
});

export async function GET(request: Request) {
  try {
    const auth = await requireTenant(Role.TENANT_ADMIN, Role.SALES, Role.WAREHOUSE, Role.FINANCE, Role.MANAGER);
    const search = new URL(request.url).searchParams.get("search")?.trim();
    const where: Prisma.CustomerWhereInput = {
      tenantId: auth.tenantId,
      ...(search ? { OR: [{ name: { contains: search, mode: "insensitive" } }, { contact: { contains: search, mode: "insensitive" } }] } : {}),
    };
    return json(await prisma.customer.findMany({ where, orderBy: { name: "asc" } }));
  } catch (error) {
    return errorResponse(error, request);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireTenant(Role.TENANT_ADMIN, Role.SALES, Role.MANAGER);
    const input = await body(request, createSchema);
    const customer = await prisma.$transaction((tx) => tx.customer.create({ data: { ...input, tenantId: auth.tenantId } }));
    return json(customer, 201);
  } catch (error) {
    return errorResponse(error, request);
  }
}
