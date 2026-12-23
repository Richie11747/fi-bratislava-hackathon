import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { buildCsp, createNonce } from "@/lib/csp";
import { isDemoMode } from "@/lib/env";

/** Paths that require a signed-in user. Role checks happen in the route layouts (see lib/auth/session.ts). */
const PROTECTED_PREFIXES = ["/dashboard", "/admin", "/judge", "/join", "/profile"];
/** Sub-pages of /hackathons/[slug] that render for anyone (they use loadPublicHackathon). */
const PUBLIC_HACKATHON_PAGES = ["results", "projects"];

function isProtected(pathname: string) {
  // /hackathons/[slug], its results and its event hub are public; the other sub-pages (lobby, team, submit...) are not
  if (pathname.startsWith("/hackathons/")) {
    const parts = pathname.split("/").filter(Boolean);
    if (parts[2] === "event") return false; // the event hub, with all its sub-pages
    return parts.length > 2 && !(parts.length === 3 && PUBLIC_HACKATHON_PAGES.includes(parts[2]));
  }
  return PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const csp = buildCsp({ nonce: createNonce(), dev: process.env.NODE_ENV === "development", supabaseUrl: url });
  /** Continues to the page; Next reads the CSP request header to put the nonce on its scripts. */
  const next = () => {
    const headers = new Headers(request.headers); // after request.cookies.set(): carries the refreshed session
    headers.set("Content-Security-Policy", csp);
    const res = NextResponse.next({ request: { headers } });
    res.headers.set("Content-Security-Policy", csp);
    return res;
  };

  // Same switch as getSessionUser(): in demo mode the Supabase keys in .env.local are ignored,
  // otherwise /login (demo user) and protected pages (no Supabase user) redirect to each other forever.
  if (isDemoMode() || !url || !key) {
    // Demo mode (or not configured yet): the session is the demo cookie (lib/demo/auth.ts, DEMO_COOKIE).
    // Without it, send protected pages to /login with the way back, as in Supabase mode.
    if (isProtected(request.nextUrl.pathname) && !request.cookies.has("fi_demo_user")) {
      return redirectToLogin(request);
    }
    return next();
  }

  let response = next();
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = next();
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // Refreshes the session cookie; must run before any redirect decision.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && isProtected(request.nextUrl.pathname)) return redirectToLogin(request);

  return response;
}

function redirectToLogin(request: NextRequest) {
  const loginUrl = request.nextUrl.clone();
  loginUrl.pathname = "/login";
  loginUrl.search = `?next=${encodeURIComponent(request.nextUrl.pathname + request.nextUrl.search)}`;
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
