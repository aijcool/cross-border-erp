import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { Role, TenantStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { body } from "@/lib/http";
import { ApiError, errorResponse } from "@/lib/errors";
import { SESSION_COOKIE, signSession } from "@/lib/session";
import { localeSchema } from "@/lib/validation";

const schema = z.object({
  email: z.string().trim().email().max(320).transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(200),
  locale: localeSchema,
});

export async function POST(request: Request) {
  try {
    const input = await body(request, schema);
    const user = await prisma.user.findUnique({
      where: { email: input.email },
      include: { tenant: { select: { status: true } } },
    });
    if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
      throw new ApiError(401, "INVALID_CREDENTIALS");
    }
    if (!user.active) throw new ApiError(403, "ACCOUNT_DISABLED");
    if (user.role === Role.SUPER_ADMIN ? user.tenantId !== null : !user.tenantId) {
      throw new ApiError(403, "INVALID_ROLE_TENANT");
    }
    if (user.tenantId && user.tenant?.status !== TenantStatus.ACTIVE) {
      throw new ApiError(403, "TENANT_SUSPENDED");
    }

    const token = await signSession({ userId: user.id, tenantId: user.tenantId, role: user.role });
    const response = NextResponse.json({
      data: {
        user: { id: user.id, email: user.email, name: user.name, role: user.role, tenantId: user.tenantId },
        locale: input.locale ?? "zh",
      },
    });
    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    if (input.locale) response.cookies.set("locale", input.locale, { sameSite: "lax", path: "/" });
    return response;
  } catch (error) {
    return errorResponse(error, request);
  }
}
