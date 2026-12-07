import { NextResponse, type NextRequest } from "next/server";
import {
  FALLBACK_RETRY_AFTER_SECONDS,
  FALLBACK_STATUS,
  isSiteDownExemptPath,
  siteDownFallbackEnabled,
} from "@/lib/fallback";

export function proxy(request: NextRequest) {
  if (!siteDownFallbackEnabled()) return NextResponse.next();
  if (isSiteDownExemptPath(request.nextUrl.pathname)) {
    return NextResponse.next();
  }

  const response = NextResponse.rewrite(new URL("/site-down", request.url), {
    status: FALLBACK_STATUS,
  });
  if (FALLBACK_STATUS === 503) {
    response.headers.set("Retry-After", String(FALLBACK_RETRY_AFTER_SECONDS));
  }
  return response;
}

export const config = {
  matcher: ["/((?!api(?:/|$)|_next(?:/|$)|assets(?:/|$)|.*\\..*).*)"],
};
