"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Sparkles, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { friendlyAuthError } from "@/features/auth/password-form";

/**
 * Sign in with Google, or with Gmail + password.
 * New accounts can only be created with Google (a database rule enforces this), so every
 * Gmail address here has been confirmed by Google. A password is optional and is set
 * after the first Google sign-in, or later in Settings.
 */
export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  // ?error=oauth: Google sign-in didn't finish. ?error=link: an old/used link was opened.
  const urlError = useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get("error") ?? "",
    () => "",
  );

  /** Sends you to Google; Google sends you back to /auth/callback, signed in. */
  async function signInWithGoogle() {
    setBusy(true);
    const { error } = await supabase().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) {
      setBusy(false);
      toast.error(
        error.message.toLowerCase().includes("provider is not enabled")
          ? "Google sign-in isn't switched on in Supabase yet."
          : friendlyAuthError(error.message),
      );
    }
    // On success the browser is already on its way to Google.
  }

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase().auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      setBusy(false);
      toast.error(friendlyAuthError(error.message));
      return;
    }
    // Make sure starter categories and settings exist (safe to repeat)
    await supabase().rpc("bootstrap_user");
    router.replace("/");
    router.refresh();
  }

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-sm rounded-lg border border-line bg-card p-6">
        <h1 className="text-3xl font-semibold">Welcome</h1>
        <p className="mt-1 text-muted-foreground">
          Money, rooms and reminders. One sign-in.
        </p>

        <p
          role="note"
          className="mt-5 flex gap-2 rounded-lg border border-terracotta/40 bg-terracotta/10 p-3 text-sm"
        >
          <Sparkles className="mt-0.5 size-4 shrink-0 text-terracotta-ink" aria-hidden />
          <span>
            <strong>Invite only for now.</strong> We haven&apos;t opened the apps to everyone
            yet. Continue with Google to request access. You can use the apps once your request
            is approved.
          </span>
        </p>

        {!isSupabaseConfigured && (
          <p
            role="alert"
            className="mt-5 flex gap-2 rounded-lg border border-amber bg-paper p-3 text-sm"
          >
            <TriangleAlert
              className="mt-0.5 size-4 shrink-0 text-amber-ink"
              aria-hidden
            />
            <span>
              <strong>Not connected yet.</strong> Add NEXT_PUBLIC_SUPABASE_URL
              and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env.local (or to
              Vercel&apos;s Environment Variables) and restart.
            </span>
          </p>
        )}

        {urlError && (
          <p
            role="alert"
            className="mt-5 flex gap-2 rounded-lg border border-brick bg-paper p-3 text-sm"
          >
            <TriangleAlert
              className="mt-0.5 size-4 shrink-0 text-brick"
              aria-hidden
            />
            {urlError === "oauth"
              ? "Google sign-in didn't finish. Please try again."
              : "That link has expired or was already used. Try signing in."}
          </p>
        )}

        <Button
          type="button"
          variant="outline"
          className="mt-6 w-full bg-card"
          onClick={signInWithGoogle}
          disabled={busy || !isSupabaseConfigured}
        >
          <GoogleLogo /> Continue with Google
        </Button>
        <p
          className="mt-5 flex items-center gap-3 text-sm text-muted-foreground"
          aria-hidden
        >
          <span className="h-px flex-1 bg-line" /> or with your password{" "}
          <span className="h-px flex-1 bg-line" />
        </p>
        <form onSubmit={signIn} className="mt-5 grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="email">Gmail address</Label>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@gmail.com"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pr-12"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
                className="absolute top-0 right-0 grid size-11 place-items-center text-muted-foreground hover:text-ink"
              >
                {showPassword ? (
                  <EyeOff className="size-5" aria-hidden />
                ) : (
                  <Eye className="size-5" aria-hidden />
                )}
              </button>
            </div>
          </div>
          <Button type="submit" disabled={busy || !isSupabaseConfigured}>
            {busy ? "Please wait…" : "Sign in"}
          </Button>
        </form>

        <p className="mt-5 border-t border-line pt-4 text-center text-sm text-muted-foreground">
          <strong className="text-ink">New here?</strong> Tap Continue with
          Google to request access. Forgot your password? Sign in with
          Google, then set a new one in Settings.
        </p>
        <p className="mt-3 text-center text-xs text-muted-foreground">
          By continuing you agree to our{" "}
          <Link href="/terms" className="underline hover:text-ink">Terms of use</Link> and{" "}
          <Link href="/privacy" className="underline hover:text-ink">Privacy policy</Link>.
        </p>
      </div>
    </main>
  );
}

/** Google's "G" mark (their brand colours, required by Google's sign-in guidelines). */
function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"
      />
    </svg>
  );
}
