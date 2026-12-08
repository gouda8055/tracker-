"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MailCheck, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/** Sign in with a link (or 6-digit code) sent to your email. No password needed. */
export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [linkFailed, setLinkFailed] = useState(false);

  useEffect(() => {
    // ?error=link means an old or already-used sign-in link was opened
    if (new URLSearchParams(window.location.search).get("error") === "link") setLinkFailed(true);
  }, []);

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase().auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    setBusy(false);
    if (error) {
      toast.error(
        error.message.includes("Signups not allowed")
          ? "This email is not allowed to sign in."
          : error.message,
      );
      return;
    }
    setSent(true);
    toast.success("Email sent. Check your inbox.");
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase().auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    if (error) {
      setBusy(false);
      toast.error("That code didn't work. Check it, or ask for a new email.");
      return;
    }
    await supabase().rpc("bootstrap_user");
    router.replace("/");
    router.refresh();
  }

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-sm rounded-lg border border-line bg-card p-6">
        <h1 className="text-3xl font-semibold">Tracker</h1>
        <p className="mt-1 text-muted-foreground">Sign in to your business activity tracker.</p>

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
            That sign-in link has expired or was already used. Please ask for a new one.
          </p>
        )}

        {!sent ? (
          <form onSubmit={sendLink} className="mt-6 grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
            <Button type="submit" disabled={busy || !isSupabaseConfigured}>
              {busy ? "Sending…" : "Email me a sign-in link"}
            </Button>
          </form>
        ) : (
          <div className="mt-6 grid gap-4">
            <p className="flex gap-2 rounded-lg bg-muted p-3 text-sm">
              <MailCheck className="mt-0.5 size-4 shrink-0 text-sage-ink" aria-hidden />
              <span>
                We sent an email to <strong>{email}</strong>. Tap the link in it, or type the 6-digit
                code below (handy when using the installed app).
              </span>
            </p>
            <form onSubmit={verifyCode} className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="code">6-digit code (optional)</Label>
                <Input
                  id="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6,10}"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={busy || code.trim().length < 6}>
                {busy ? "Checking…" : "Sign in with code"}
              </Button>
            </form>
            <Button variant="ghost" onClick={() => setSent(false)}>
              Use a different email
            </Button>
          </div>
        )}
      </div>
    </main>
  );
}
