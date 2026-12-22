"use client";

import { useState } from "react";
import { Check, Inbox, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Card, ErrorBox, Loading, Pill } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase/client";
import { useData } from "@/lib/use-data";
import { formatDate } from "@/lib/format";
import { ACCESS_REQUESTS_CHANGED } from "./account-shell";

type Row = {
  user_id: string;
  email: string;
  full_name: string | null;
  reason: string | null;
  status: "pending" | "approved" | "declined";
  is_admin: boolean;
  requested_at: string;
  decided_at: string | null;
  terms_version: string | null;
};

const FILTERS = [
  { id: "pending", label: "Waiting" },
  { id: "approved", label: "Approved" },
  { id: "declined", label: "Declined" },
] as const;
type Filter = (typeof FILTERS)[number]["id"];

async function loadRequests(filter: Filter) {
  const { data: isAdmin } = await supabase().rpc("app_is_admin");
  if (!isAdmin) throw new Error("Only the owner can see access requests.");
  const { data, error } = await supabase()
    .from("app_access")
    .select("user_id, email, full_name, reason, status, is_admin, requested_at, decided_at, terms_version")
    .eq("status", filter)
    .order("requested_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return (data ?? []) as Row[];
}

/** Owner only: approve or decline people who asked to use the apps. */
export function AccessRequestsPage() {
  const [filter, setFilter] = useState<Filter>("pending");
  const { data, loading, error, reload } = useData(() => loadRequests(filter), [filter]);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function decide(row: Row, approve: boolean) {
    setBusyId(row.user_id);
    const { error: rpcError } = await supabase().rpc("app_decide_access", {
      p_user: row.user_id,
      p_approve: approve,
    });
    setBusyId(null);
    if (rpcError) return toast.error("Couldn't save that. Please try again.");
    const who = row.full_name || row.email;
    toast.success(
      approve
        ? `${who} can now use the apps.`
        : row.status === "approved"
          ? `${who}'s access was removed.`
          : `${who}'s request was declined.`,
    );
    window.dispatchEvent(new Event(ACCESS_REQUESTS_CHANGED));
    reload();
  }

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Access requests"
        description="People who signed in with Google and asked to use the apps. Only you see this."
      />

      <div role="group" aria-label="Show" className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={
              "min-h-11 rounded-full border px-4 text-sm font-medium " +
              (filter === f.id ? "border-espresso bg-espresso text-on-espresso" : "border-line bg-card hover:bg-muted")
            }
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorBox message={error} />
      ) : !data?.length ? (
        <Card>
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <Inbox className="size-8 text-muted-foreground" aria-hidden />
            <p className="font-semibold">
              {filter === "pending" ? "No requests waiting" : filter === "approved" ? "No one approved yet" : "No declined requests"}
            </p>
            <p className="text-sm text-muted-foreground">
              New requests appear here when someone signs in with Google and asks for access.
            </p>
          </div>
        </Card>
      ) : (
        <ul className="grid gap-3">
          {data.map((r) => (
            <li key={r.user_id}>
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{r.full_name || r.email.split("@")[0]}</p>
                    <p className="truncate text-sm text-muted-foreground">{r.email}</p>
                  </div>
                  {r.status === "pending" ? (
                    <Pill tone="warn">Waiting</Pill>
                  ) : r.status === "approved" ? (
                    <Pill tone="ok">{r.is_admin ? "Approved · you" : "Approved"}</Pill>
                  ) : (
                    <Pill tone="bad">Declined</Pill>
                  )}
                </div>
                {r.reason && <p className="mt-3 rounded-lg bg-paper p-3 text-sm">“{r.reason}”</p>}
                <p className="mt-3 text-xs text-muted-foreground">
                  Asked {formatDate(r.requested_at)}
                  {r.terms_version ? ` · agreed to terms (${r.terms_version}), confirmed 18+` : ""}
                  {r.decided_at ? ` · decided ${formatDate(r.decided_at)}` : ""}
                </p>
                {!r.is_admin && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {r.status !== "approved" && (
                      <Button onClick={() => decide(r, true)} disabled={busyId === r.user_id}>
                        <Check className="size-4" aria-hidden /> Approve
                      </Button>
                    )}
                    {r.status !== "declined" && (
                      <Button
                        variant="outline"
                        onClick={() => decide(r, false)}
                        disabled={busyId === r.user_id}
                      >
                        <X className="size-4" aria-hidden /> {r.status === "approved" ? "Remove access" : "Decline"}
                      </Button>
                    )}
                  </div>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
