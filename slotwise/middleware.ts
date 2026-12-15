import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/api/auth/callback/credentials" && request.method === "POST") {
    const forwarded = request.headers.get("x-forwarded-for");
    const ip = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
    const limit = rateLimit(`login:${ip}`, 10, 15 * 60 * 1000);
    if (!limit.success) return rateLimitResponse(limit);
    return NextResponse.next();
  }

  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });

  if (!token) {
    const url = new URL("/login", request.url);
    url.searchParams.set("callbackUrl", `${request.nextUrl.pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard", "/dashboard/:path*", "/api/auth/callback/credentials"],
};
