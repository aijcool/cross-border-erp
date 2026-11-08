import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySession } from "./lib/session";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const locale = pathname.startsWith("/en") ? "en" : "zh";
  const isLoginPage = pathname === `/${locale}/login`;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySession(token) : null;

  if (isLoginPage) {
    return session ? NextResponse.redirect(new URL(`/${locale}`, request.url)) : NextResponse.next();
  }
  if (!session) {
    const login = new URL(`/${locale}/login`, request.url);
    login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/zh/:path*", "/en/:path*"],
};
