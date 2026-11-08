import { SignJWT, jwtVerify } from "jose";
import type { Role } from "@prisma/client";

export const SESSION_COOKIE = "northstar_session";

export interface SessionClaims {
  userId: string;
  tenantId: string | null;
  role: Role;
}

function secret(): Uint8Array {
  const value = process.env.SESSION_SECRET;
  if (!value) throw new Error("SESSION_SECRET is required");
  if (process.env.REQUIRE_STRONG_SECRETS === "true" && (value.length < 32 || value === "change-me")) {
    throw new Error("A strong SESSION_SECRET is required");
  }
  return new TextEncoder().encode(value);
}

export async function signSession(claims: SessionClaims): Promise<string> {
  return new SignJWT({ tenantId: claims.tenantId, role: claims.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.userId)
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(secret());
}

export async function verifySession(token: string): Promise<SessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (!payload.sub || typeof payload.role !== "string") return null;
    return {
      userId: payload.sub,
      tenantId: typeof payload.tenantId === "string" ? payload.tenantId : null,
      role: payload.role as Role,
    };
  } catch {
    return null;
  }
}
