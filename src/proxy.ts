import { NextResponse, type NextRequest } from "next/server";

// Whole-site password (HTTP Basic auth). The trip data includes addresses, booking codes
// and host phone numbers, so nothing is served without it. Username can be anything.
export function proxy(request: NextRequest) {
  const password = process.env.SITE_PASSWORD;
  if (!password) {
    // Fail closed in production if the env var is missing; allow local dev without it.
    if (process.env.NODE_ENV !== "production") return NextResponse.next();
    return new NextResponse("SITE_PASSWORD is not configured", { status: 503 });
  }

  const header = request.headers.get("authorization") ?? "";
  if (header.startsWith("Basic ")) {
    const decoded = atob(header.slice(6));
    const supplied = decoded.slice(decoded.indexOf(":") + 1);
    if (safeEqual(supplied, password)) return NextResponse.next();
  }

  return new NextResponse("Password required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Japan 2027", charset="UTF-8"' },
  });
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|maplibre/).*)"],
};
