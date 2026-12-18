"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleCheck, Clock, LogOut, OctagonAlert, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loading, ErrorBox } from "@/components/bits";
import { supabase } from "@/lib/supabase/client";
import { useData } from "@/lib/use-data";
import { formatDate } from "@/lib/format";
import { TERMS_VERSION } from "@/lib/access";
import { RgLogo } from "@/components/shell/rg-logo";

type Access = { status: "pending" | "approved" | "declined"; requested_at: string } | null;

async function loadState() {
  const { data: auth } = await supabase().auth.getUser();
  const user = auth.user;
  if (!user) throw new Error("Please sign in again.");
  const { data, error } = await supabase()
    .from("app_access")
    .select("status, requested_at")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return {
    email: user.email ?? "",
    name: (user.user_metadata?.full_name as string | undefined) ?? "",
    access: data as Access,
  };
}

/**
 * Shown to anyone who has signed in with Google but isn't approved yet.
 * They tick the boxes and send a request; the owner approves it in Settings › Access requests.
 */
export function RequestAccess() {
  const router = useRouter();
  const { data, loading, error, reload } = useData(loadState, []);
  const [reason, setReason] = useState("");
  const [agree, setAgree] = useState(false);
  const [adult, setAdult] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!agree || !adult || !consent) return toast.error("Please tick all three boxes.");
    setBusy(true);
    const { data: result, error: rpcError } = await supabase().rpc("app_request_access", {
      p_reason: reason,
      p_terms_version: TERMS_VERSION,
      p_agree_terms: agree,
      p_confirm_adult: adult,
      p_consent_email: consent,
    });
    setBusy(false);
    if (rpcError) return toast.error("Couldn't send your request. Please try again.");
    if (result === "approved") return openApps();
    toast.success("Request sent.");
    reload();
  }

  function openApps() {
    router.replace("/");
    router.refresh();
  }

  async function signOut() {
    await supabase().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  const status = data?.access?.status;

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-line bg-card p-6 md:p-8">
        <RgLogo className="h-7 w-auto text-ink" />

        {loading ? (
          <div className="mt-6"><Loading /></div>
        ) : error || !data ? (
          <div className="mt-6"><ErrorBox message={error ?? "Please sign in again."} /></div>
        ) : status === "approved" ? (
          <>
            <CircleCheck className="mt-6 size-8 text-sage-ink" aria-hidden />
            <h1 className="mt-3 text-2xl font-bold">You&apos;re approved</h1>
            <p className="mt-1 text-muted-foreground">Your apps are ready.</p>
            <Button className="mt-6 w-full" onClick={openApps}>Open my apps</Button>
          </>
        ) : status === "pending" ? (
          <>
            <Clock className="mt-6 size-8 text-amber-ink" aria-hidden />
            <h1 className="mt-3 text-2xl font-bold">Request sent</h1>
            <p className="mt-1 text-muted-foreground">
              We got your request on {formatDate(data.access!.requested_at)}. You can use the
              apps as soon as it&apos;s approved. Come back here any time to check.
            </p>
            <p className="mt-4 rounded-lg border border-line bg-paper p-3 text-sm">
              Signed in as <strong>{data.email}</strong>
            </p>
            <Button className="mt-6 w-full" variant="outline" onClick={reload}>Check again</Button>
          </>
        ) : (
          <>
            <Sparkles className="mt-6 size-8 text-terracotta-ink" aria-hidden />
            <h1 className="mt-3 text-2xl font-bold">Request access</h1>
            <p className="mt-1 text-muted-foreground">
              We haven&apos;t opened the apps to everyone yet. Send a request and we&apos;ll let
              you in once it&apos;s approved.
            </p>

            {status === "declined" && (
              <p role="alert" className="mt-4 flex gap-2 rounded-lg border border-brick/40 bg-brick/5 p-3 text-sm text-brick">
                <OctagonAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                Your earlier request wasn&apos;t approved. You can send a new one.
              </p>
            )}

            <form onSubmit={send} className="mt-5 grid gap-4">
              <div className="rounded-lg border border-line bg-paper p-3 text-sm">
                <p className="font-semibold">{data.name || data.email.split("@")[0]}</p>
                <p className="text-muted-foreground">{data.email}</p>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="reason">Why do you want access? (optional)</Label>
                <Textarea
                  id="reason"
                  maxLength={500}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="For example: to share files with my team"
                />
              </div>

              <fieldset className="grid gap-1">
                <legend className="sr-only">Agreements</legend>
                <Tick checked={agree} onChange={setAgree}>
                  I agree to the{" "}
                  <Link href="/terms" target="_blank" className="font-semibold underline">Terms of use</Link>{" "}
                  and the{" "}
                  <Link href="/privacy" target="_blank" className="font-semibold underline">Privacy policy</Link>.
                </Tick>
                <Tick checked={adult} onChange={setAdult}>I am 18 years old or over.</Tick>
                <Tick checked={consent} onChange={setConsent}>
                  I allow my Google name and Gmail address to be used to review this request and
                  to give me access.
                </Tick>
              </fieldset>

              <Button type="submit" disabled={busy || !agree || !adult || !consent}>
                {busy ? "Sending…" : "Send request"}
              </Button>
            </form>
          </>
        )}

        <button
          type="button"
          onClick={signOut}
          className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground hover:text-ink"
        >
          <LogOut className="size-4" aria-hidden /> Sign out
        </button>
      </div>
    </main>
  );
}

function Tick({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex min-h-11 items-start gap-3 py-1 text-sm">
      <input
        type="checkbox"
        className="mt-0.5 size-5 shrink-0 accent-espresso"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>{children}</span>
    </label>
  );
}
