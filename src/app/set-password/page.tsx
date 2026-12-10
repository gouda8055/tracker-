"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase/client";
import { PasswordForm, friendlyAuthError } from "@/features/auth/password-form";

/** Shown once, after your first Google sign-in. Setting a password is optional. */
export default function SetPasswordPage() {
  const router = useRouter();
  const [skipping, setSkipping] = useState(false);

  function goToApp() {
    router.replace("/");
    router.refresh();
  }

  async function skip() {
    setSkipping(true);
    // Remember the choice so this screen isn't shown again
    const { error } = await supabase().auth.updateUser({
      data: { password_choice: "skipped" },
    });
    if (error) {
      setSkipping(false);
      toast.error(friendlyAuthError(error.message));
      return;
    }
    goToApp();
  }

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-sm rounded-lg border border-line bg-card p-6">
        <KeyRound className="size-8 text-terracotta" aria-hidden />
        <h1 className="mt-3 text-2xl font-semibold">
          Set a password (optional)
        </h1>
        <p className="mt-2 text-muted-foreground">
          Google has confirmed your Gmail. If you set a password, you can also
          sign in by typing your Gmail and password. You can always use Continue
          with Google instead.
        </p>
        <div className="mt-6">
          <PasswordForm submitLabel="Save password" onSaved={goToApp} />
        </div>
        <Button
          variant="ghost"
          className="mt-3 w-full"
          onClick={skip}
          disabled={skipping}
        >
          {skipping ? "Please wait…" : "Skip — I'll only use Google"}
        </Button>
        <p className="mt-3 text-center text-sm text-muted-foreground">
          You can set or change it later in Settings → Account.
        </p>
      </div>
    </main>
  );
}
