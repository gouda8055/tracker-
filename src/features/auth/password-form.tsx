"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase/client";

/** Turns Supabase's password errors into plain sentences. */
export function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials"))
    return "Wrong Gmail or password. If you haven't set a password yet, use Continue with Google.";
  if (m.includes("different from the old password"))
    return "That's already your password. Choose a new one.";
  if (m.includes("reauthentication") || m.includes("session"))
    return "Please sign out, sign in with Google again, then try once more.";
  if (m.includes("rate limit"))
    return "Too many tries. Please wait a minute and try again.";
  if (m.includes("fetch"))
    return "Can't reach the server. Check your internet.";
  return message;
}

/**
 * Set or change the password for the signed-in account.
 * The account was created with Google, so the Gmail address is already proven;
 * the password just adds a second way to sign in (Gmail + password).
 */
export function PasswordForm({
  submitLabel,
  onSaved,
}: {
  submitLabel: string;
  onSaved: () => void;
}) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  const problem =
    password.length > 0 && password.length < 8
      ? "Use at least 8 characters."
      : confirm.length > 0 && confirm !== password
        ? "The two passwords don't match."
        : null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8 || password !== confirm) return;
    setBusy(true);
    const { error } = await supabase().auth.updateUser({
      password,
      data: { password_choice: "set" },
    });
    setBusy(false);
    if (error) {
      toast.error(friendlyAuthError(error.message));
      return;
    }
    setPassword("");
    setConfirm("");
    toast.success(
      "Password saved. You can now sign in with your Gmail and this password.",
    );
    onSaved();
  }

  return (
    <form onSubmit={save} className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor="new-password">New password</Label>
        <div className="relative">
          <Input
            id="new-password"
            type={show ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="pr-12"
            aria-describedby="new-password-hint"
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? "Hide password" : "Show password"}
            aria-pressed={show}
            className="absolute top-0 right-0 grid size-11 place-items-center text-muted-foreground hover:text-ink"
          >
            {show ? (
              <EyeOff className="size-5" aria-hidden />
            ) : (
              <Eye className="size-5" aria-hidden />
            )}
          </button>
        </div>
        <p id="new-password-hint" className="text-sm text-muted-foreground">
          At least 8 characters.
        </p>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="confirm-password">Type it again</Label>
        <Input
          id="confirm-password"
          type={show ? "text" : "password"}
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          aria-invalid={!!problem}
          aria-describedby={problem ? "password-problem" : undefined}
        />
      </div>
      {problem && (
        <p id="password-problem" role="alert" className="text-sm text-brick">
          {problem}
        </p>
      )}
      <Button
        type="submit"
        disabled={busy || !!problem || !password || !confirm}
      >
        {busy ? "Saving…" : submitLabel}
      </Button>
    </form>
  );
}
