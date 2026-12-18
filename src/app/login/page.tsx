"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Sparkles, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { friendlyAuthError } from "@/features/auth/password-form";
import { ThemeToggle } from "@/components/shell/theme-toggle";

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
    <div className="flex min-h-dvh gap-4 bg-paper p-3 text-ink md:h-dvh md:overflow-hidden md:p-4">
      <main className="flex min-h-[calc(100dvh-1.5rem)] flex-1 flex-col overflow-y-auto px-3 py-3 md:min-h-0 md:px-6 md:py-4">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2.5 font-heading text-xl font-extrabold">
            <span className="grid size-10 place-items-center rounded-xl bg-espresso text-[15px] text-on-espresso" aria-hidden>
              RG
            </span>
            <span className="sr-only">RG</span>
          </span>
          <ThemeToggle />
        </div>

        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center gap-3.5 py-4">
          <div>
            <h1 className="font-heading text-4xl leading-none font-bold tracking-[-0.045em] md:text-5xl">Welcome</h1>
            <p className="mt-2 text-base text-muted-foreground">Sign in to open your apps.</p>
          </div>

          <p role="note" className="flex gap-2.5 rounded-2xl border border-line bg-card p-3 text-[13px] leading-snug">
            <Sparkles className="mt-0.5 size-4 shrink-0 text-terracotta-ink" aria-hidden />
            <span>
              <strong>Invite only for now.</strong> We haven&apos;t opened the apps to everyone yet.
              Continue with Google to request access. You can use the apps once your request is approved.
            </span>
          </p>

          {!isSupabaseConfigured && (
            <p role="alert" className="flex gap-2 rounded-2xl border border-amber bg-card p-3 text-sm">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-ink" aria-hidden />
              <span>
                <strong>Not connected yet.</strong> Add NEXT_PUBLIC_SUPABASE_URL and
                NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env.local (or to Vercel&apos;s Environment
                Variables) and restart.
              </span>
            </p>
          )}

          {urlError && (
            <p role="alert" className="flex gap-2 rounded-2xl border border-brick bg-card p-3 text-sm">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-brick" aria-hidden />
              {urlError === "oauth"
                ? "Google sign-in didn't finish. Please try again."
                : "That link has expired or was already used. Try signing in."}
            </p>
          )}

          <button
            type="button"
            onClick={signInWithGoogle}
            disabled={busy || !isSupabaseConfigured}
            className="flex min-h-12 items-center justify-center gap-3 rounded-2xl bg-espresso text-base font-semibold text-on-espresso hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
          >
            <GoogleLogo /> Continue with Google
          </button>

          <p className="flex items-center gap-3.5 text-sm text-muted-foreground" aria-hidden>
            <span className="h-px flex-1 bg-line" /> or use your Gmail and password <span className="h-px flex-1 bg-line" />
          </p>

          <form onSubmit={signIn} className="grid gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="email" className="text-sm">Gmail address</Label>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gmail.com"
                className="h-12 rounded-2xl bg-card px-4 text-base"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="password" className="text-sm">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Your password"
                  className="h-12 rounded-2xl bg-card px-4 pr-14 text-base"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute top-0.5 right-0.5 grid size-11 place-items-center text-muted-foreground hover:text-ink"
                >
                  {showPassword ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={busy || !isSupabaseConfigured}
              className="min-h-12 rounded-2xl border border-line text-base font-semibold hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
            >
              {busy ? "Please wait…" : "Sign in"}
            </button>
          </form>

          <p className="text-center text-[13px] leading-snug text-muted-foreground">
            <strong className="font-semibold text-ink">New here?</strong> Continue with Google to request
            access. Forgot your password? Sign in with Google, then set a new one in Settings.
          </p>
          <p className="text-center text-xs text-muted-foreground">
            By continuing you agree to our{" "}
            <Link href="/terms" className="underline hover:text-ink">Terms of use</Link> and{" "}
            <Link href="/privacy" className="underline hover:text-ink">Privacy policy</Link>.
          </p>
        </div>
      </main>

      <aside
        aria-label="RG apps"
        className="relative hidden flex-[1.15] overflow-hidden rounded-[24px] bg-hero md:block"
      >
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(120%_80%_at_80%_10%,var(--color-app-rooms)_0%,transparent_55%),radial-gradient(90%_70%_at_10%_90%,var(--color-app-rooms-2)_0%,transparent_60%)] opacity-60"
        />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-transparent from-50% to-hero-deep/80" />
        <div className="absolute right-7 bottom-7 left-7 text-hero-text">
          <p className="font-heading text-[clamp(22px,2.6vw,36px)] leading-[1.05] font-bold tracking-[-0.035em]">
            Money, rooms and reminders.
            <br />
            One sign-in.
          </p>
          <p className="mt-2.5 text-sm opacity-85">Tracker · Rooms · Reminders · Settings</p>
        </div>
      </aside>
    </div>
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
