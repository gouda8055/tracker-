"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, MailCheck, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type Mode = "signin" | "signup";

/** Turns Supabase's sign-in errors into plain sentences. */
function friendly(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) return "Wrong email or password.";
  if (m.includes("email not confirmed")) return "Please confirm your email first — check your inbox for the link.";
  if (m.includes("already registered") || m.includes("already been registered")) return "An account with this email already exists. Sign in instead.";
  if (m.includes("signups not allowed") || m.includes("signup is disabled")) return "Creating new accounts is turned off.";
  if (m.includes("password")) return message; // e.g. "Password should be at least 8 characters"
  if (m.includes("rate limit")) return "Too many tries. Please wait a minute and try again.";
  if (m.includes("fetch")) return "Can't reach the server. Check your internet.";
  return message;
}

/** Sign in with email + password, or create a new account. */
export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);
  // ?error=link means an old or already-used confirmation link was opened
  const linkFailed = useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get("error") === "link",
    () => false,
  );

  const passwordProblem =
    mode === "signup" && password.length > 0 && password.length < 8
      ? "Use at least 8 characters."
      : mode === "signup" && confirm.length > 0 && confirm !== password
        ? "The two passwords don't match."
        : null;

  async function enterApp() {
    // First sign-in: create starter categories and settings (safe to repeat)
    await supabase().rpc("bootstrap_user");
    router.replace("/");
    router.refresh();
  }

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase().auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setBusy(false);
      toast.error(friendly(error.message));
      return;
    }
    await enterApp();
  }

  async function signUp(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8 || password !== confirm) return;
    setBusy(true);
    const { data, error } = await supabase().auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) {
      setBusy(false);
      toast.error(friendly(error.message));
      return;
    }
    if (data.session) {
      toast.success("Account created. Welcome!");
      await enterApp();
      return;
    }
    // Supabase is set to "confirm email": the person must click the link first
    setBusy(false);
    setCheckEmail(true);
  }

  function switchMode(next: Mode) {
    setMode(next);
    setPassword("");
    setConfirm("");
    setCheckEmail(false);
  }

  const PasswordToggle = (
    <button
      type="button"
      onClick={() => setShowPassword((s) => !s)}
      aria-label={showPassword ? "Hide password" : "Show password"}
      aria-pressed={showPassword}
      className="absolute top-0 right-0 grid size-11 place-items-center text-muted-foreground hover:text-ink"
    >
      {showPassword ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
    </button>
  );

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-sm rounded-lg border border-line bg-card p-6">
        <h1 className="text-3xl font-semibold">Tracker</h1>
        <p className="mt-1 text-muted-foreground">
          {mode === "signin" ? "Sign in to your business activity tracker." : "Create your account."}
        </p>

        {!isSupabaseConfigured && (
          <p role="alert" className="mt-5 flex gap-2 rounded-lg border border-amber bg-paper p-3 text-sm">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-ink" aria-hidden />
            <span>
              <strong>Not connected yet.</strong> Add NEXT_PUBLIC_SUPABASE_URL and
              NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env.local (or to Vercel&apos;s Environment
              Variables) and restart.
            </span>
          </p>
        )}

        {linkFailed && (
          <p role="alert" className="mt-5 flex gap-2 rounded-lg border border-brick bg-paper p-3 text-sm">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-brick" aria-hidden />
            That confirmation link has expired or was already used. Try signing in.
          </p>
        )}

        {checkEmail ? (
          <div className="mt-6 grid gap-4">
            <p className="flex gap-2 rounded-lg bg-muted p-3 text-sm">
              <MailCheck className="mt-0.5 size-4 shrink-0 text-sage-ink" aria-hidden />
              <span>
                Account created. We sent a confirmation email to <strong>{email}</strong>. Tap the link in it,
                then come back and sign in.
              </span>
            </p>
            <Button variant="outline" onClick={() => switchMode("signin")}>
              Go to sign in
            </Button>
          </div>
        ) : (
          <form onSubmit={mode === "signin" ? signIn : signUp} className="mt-6 grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete={mode === "signin" ? "username" : "email"}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  required
                  minLength={mode === "signup" ? 8 : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-12"
                  aria-describedby={mode === "signup" ? "password-hint" : undefined}
                />
                {PasswordToggle}
              </div>
              {mode === "signup" && (
                <p id="password-hint" className="text-sm text-muted-foreground">
                  At least 8 characters.
                </p>
              )}
            </div>
            {mode === "signup" && (
              <div className="grid gap-2">
                <Label htmlFor="confirm">Type the password again</Label>
                <Input
                  id="confirm"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  aria-invalid={!!passwordProblem}
                  aria-describedby={passwordProblem ? "password-problem" : undefined}
                />
              </div>
            )}
            {passwordProblem && (
              <p id="password-problem" role="alert" className="text-sm text-brick">
                {passwordProblem}
              </p>
            )}
            <Button
              type="submit"
              disabled={busy || !isSupabaseConfigured || (mode === "signup" && (!!passwordProblem || !confirm))}
            >
              {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
            </Button>
          </form>
        )}

        {!checkEmail && (
          <p className="mt-5 border-t border-line pt-4 text-center text-sm">
            {mode === "signin" ? "New here? " : "Already have an account? "}
            <button
              type="button"
              onClick={() => switchMode(mode === "signin" ? "signup" : "signin")}
              className="min-h-11 font-medium text-terracotta-ink underline underline-offset-4"
            >
              {mode === "signin" ? "Create an account" : "Sign in"}
            </button>
          </p>
        )}
      </div>
    </main>
  );
}
