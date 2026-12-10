import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/supabase/env";

// Pages anyone may open without signing in.
const PUBLIC_PATHS = ["/login", "/auth/"];

/**
 * Runs before every page loads:
 * 1. refreshes your login so you stay signed in
 * 2. sends you to /login if you are not signed in
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p));

  if (!isSupabaseConfigured) {
    // Database keys not added yet: the login page explains what to do.
    return isPublic ? NextResponse.next() : redirectTo(request, "/login");
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });

  // Only decides where to send you (sign-in page or app), and refreshes the login cookie
  // when it is about to expire. It reads the cookie instead of asking Supabase each time,
  // so moving between pages stays fast. Your data is protected by the database rules (RLS),
  // which check the login properly on every request.
  const { data } = await supabase.auth.getSession();
  const signedIn = Boolean(data.session?.user?.id);

  if (!signedIn && !isPublic) {
    const target = redirectTo(request, "/login");
    // Keep any refreshed cookies on the redirect too
    for (const cookie of response.cookies.getAll()) target.cookies.set(cookie);
    return target;
  }
  if (signedIn && pathname === "/login") return redirectTo(request, "/");

  return response;
}

function redirectTo(request: NextRequest, path: string) {
  const url = request.nextUrl.clone();
  url.pathname = path;
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    // Everything except static files, icons, the service worker and the manifest
    "/((?!_next/static|_next/image|icons/|tesseract/|sw.js|offline.html|manifest.webmanifest|icon.svg|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|js|wasm|gz)$).*)",
  ],
};
