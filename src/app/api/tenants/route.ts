import { Role, TenantStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { body, json } from "@/lib/http";
import { errorResponse } from "@/lib/errors";
import { trimmed } from "@/lib/validation";
import { DEFAULT_WAREHOUSE } from "@/lib/warehouses";

const createSchema = z.object({
  name: trimmed,
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80),
  status: z.nativeEnum(TenantStatus).default("ACTIVE"),
});

export async function GET(request: Request) {
  try {
    await requireAuth(Role.SUPER_ADMIN);
    return json(await prisma.tenant.findMany({ orderBy: { createdAt: "desc" } }));
  } catch (error) {
    return errorResponse(error, request);
  }
}

export async function POST(request: Request) {
  try {
    await requireAuth(Role.SUPER_ADMIN);
    const input = await body(request, createSchema);
    const tenant = await prisma.$transaction((tx) => tx.tenant.create({
      data: { ...input, warehouses: { create: DEFAULT_WAREHOUSE } },
    }));
    return json(tenant, 201);
  } catch (error) {
    return errorResponse(error, request);
  }
}
