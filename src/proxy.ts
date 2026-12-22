import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { SUPABASE_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/supabase/env";
import { ACCESS_COOKIE } from "@/lib/access";

// Pages anyone may open without signing in.
const PUBLIC_PATHS = ["/login", "/auth/", "/terms", "/privacy"];
// Pages a signed-in person may open before the owner has approved them.
const WAITING_PATHS = ["/request-access", "/terms", "/privacy", "/auth/"];

/**
 * Runs before every page loads:
 * 1. refreshes your login so you stay signed in
 * 2. sends you to /login if you are not signed in
 * 3. sends you to /request-access until the owner has approved your account
 */
export async function proxy(request: NextRequest, event: NextFetchEvent) {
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

  // Invite-only: is this account approved? The answer is remembered for 10 minutes in a
  // cookie so pages stay fast. The cookie only decides which screen you see — the database
  // itself refuses every read and write from accounts that aren't approved.
  if (signedIn) {
    const userId = data.session!.user.id;
    const waitingPage = WAITING_PATHS.some((p) => pathname === p || pathname.startsWith(p));
    let approved = request.cookies.get(ACCESS_COOKIE)?.value === userId;
    if (!approved) {
      const { data: row } = await supabase
        .from("app_access")
        .select("status")
        .eq("user_id", userId)
        .maybeSingle();
      approved = row?.status === "approved";
      if (approved) {
        // First visit after approval: create starter categories and settings (safe to repeat).
        // Runs in the background so the page doesn't wait for it.
        event.waitUntil(Promise.resolve(supabase.rpc("bootstrap_user")));
        response.cookies.set(ACCESS_COOKIE, userId, {
          httpOnly: true,
          sameSite: "lax",
          secure: true,
          path: "/",
          maxAge: 600,
        });
      } else {
        response.cookies.delete(ACCESS_COOKIE);
      }
    }
    if (!approved && !waitingPage) return withCookies(redirectTo(request, "/request-access"), response);
    if (approved && pathname === "/request-access") return withCookies(redirectTo(request, "/"), response);
  }

  return response;
}

/** Copies refreshed login cookies onto a redirect. */
function withCookies(target: NextResponse, from: NextResponse) {
  for (const cookie of from.cookies.getAll()) target.cookies.set(cookie);
  return target;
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
    "/((?!_next/static|_next/image|icons/|media/|tesseract/|sw.js|offline.html|manifest.webmanifest|icon.svg|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|js|wasm|gz|mp4)$).*)",
  ],
};
