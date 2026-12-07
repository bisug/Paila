import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { isSupabaseConfigured } from "@/lib/server/guardrails";

const ADMIN_PREFIX = "/admin";

// Route prefixes served by the (app) route group — the authenticated experience.
const APP_PREFIXES = [
  "/booking",
  "/guide",
  "/guides",
  "/hotels",
  "/impact",
  "/map",
  "/notifications",
  "/preferences",
  "/profile",
  "/scan",
  "/talk",
  "/transport",
];

export async function proxy(request: NextRequest) {
  const response = NextResponse.next({ request });

  // Demo mode: no real session to refresh or authorize against. Route-level
  // admin access is enforced by the server action's requireAdmin() against the
  // in-memory mock; this guard activates once a real Supabase project is wired.
  if (!isSupabaseConfigured()) return response;

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // Authenticated (app) routes require a session; send visitors to login.
  // "/" stays public so signed-out visitors can browse the catalogue
  // ("Browse without account"); server actions still enforce auth.
  const isAppRoute = APP_PREFIXES.some((p) => pathname.startsWith(p));
  if (isAppRoute && !user) {
    // Preserve the destination so login can return the user to it (open-redirect
    // is handled by getSafeRedirectPath on the login side).
    return NextResponse.redirect(
      new URL(`/login?next=${encodeURIComponent(pathname)}`, request.url),
    );
  }

  if (pathname.startsWith(ADMIN_PREFIX)) {
    if (!user) {
      return NextResponse.redirect(new URL("/", request.url));
    }

    // Fast-path: check JWT app_metadata claims (zero database roundtrip at the edge)
    const appRoles = (user.app_metadata?.roles as string[] | undefined) ?? [];
    if (appRoles.includes("admin")) {
      return response;
    }

    // Fallback: check user_roles table in case JWT claim has not refreshed yet
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
    const isAdmin = roles?.some((r: { role: string }) => r.role === "admin");
    if (!isAdmin) {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
