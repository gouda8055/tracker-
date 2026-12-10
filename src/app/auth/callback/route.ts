import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * Google sign-in and email confirmation links land here.
 * It swaps the one-time code for a login cookie, then opens the dashboard
 * (or, after a first Google sign-in, the optional "Set a password" screen).
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  // Google (or Supabase) said no — e.g. you pressed Cancel on Google's screen
  if (url.searchParams.get("error")) {
    return NextResponse.redirect(new URL("/login?error=oauth", url.origin));
  }
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;

  const supabase = await supabaseServer();
  let ok = false;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    ok = !error;
  }

  if (ok) {
    // First sign-in: create default categories and settings (safe to repeat)
    await supabase.rpc("bootstrap_user");
    // First Google sign-in: offer to set a password (once). Accounts first made with
    // email + password already have one, so they skip this.
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    const providers: string[] = user?.app_metadata?.providers ?? [];
    const askForPassword =
      !!user &&
      !providers.includes("email") &&
      !user.user_metadata?.password_choice;
    return NextResponse.redirect(
      new URL(askForPassword ? "/set-password" : "/", url.origin),
    );
  }
  return NextResponse.redirect(new URL("/login?error=link", url.origin));
}
