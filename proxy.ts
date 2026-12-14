import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { RESTORE_THEME } from "@/lib/theme-script";

// Defense-in-depth only: this proxy performs cheap, optimistic checks. The
// real authorization always happens server-side in requireAdminApi() and
// requireAdmin(), so bypassing the proxy cannot grant access.
const themeHash =
  "'sha256-" +
  createHash("sha256").update(RESTORE_THEME).digest("base64") +
  "'";
const sessionTokenPattern = /^[a-f0-9]{64}$/;

function contentSecurityPolicy(nonce: string, isDev: boolean, isHttps: boolean) {
  const directives = [
    "default-src 'self'",
    "script-src 'self' 'nonce-" +
      nonce +
      "' 'strict-dynamic' " +
      themeHash +
      (isDev ? " 'unsafe-eval'" : ""),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://res.cloudinary.com",
    "media-src 'self' blob: https://res.cloudinary.com",
    "font-src 'self' data:",
    "connect-src 'self' https://api.cloudinary.com https://res.cloudinary.com" +
      (isDev ? " ws: wss:" : ""),
    "frame-src https://www.google.com https://maps.google.com",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  if (!isDev && isHttps) directives.push("upgrade-insecure-requests");
  return directives.join("; ");
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get("onebite_session")?.value;
  const signedIn = !!token && sessionTokenPattern.test(token);

  if (pathname.startsWith("/api/admin") && !signedIn)
    return NextResponse.json(
      { error: "Please sign in to the restaurant CMS." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  if (
    pathname.startsWith("/admin") &&
    pathname !== "/admin/login" &&
    !signedIn
  )
    return NextResponse.redirect(new URL("/admin/login", request.url));

  const isDev = process.env.NODE_ENV === "development";
  const isHttps =
    request.nextUrl.protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  if (!pathname.startsWith("/api/"))
    response.headers.set(
      "Content-Security-Policy",
      contentSecurityPolicy(nonce, isDev, isHttps),
    );
  if (pathname.startsWith("/admin"))
    response.headers.set("Cache-Control", "no-store");
  // Browsers only honor HSTS received over HTTPS; production deployments
  // are HTTPS, so emit it for every production response.
  if (!isDev)
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains",
    );
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
