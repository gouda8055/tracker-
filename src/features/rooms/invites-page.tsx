"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, LockKeyhole, Mail, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { ErrorBox, Loading, Pill } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase/client";
import { useData, must } from "@/lib/use-data";
import { formatDate } from "@/lib/format";
import { roomError } from "./rooms-page";
import { ROOMS_INVITES_CHANGED } from "./settings";

type Invite = {
  id: string;
  room_id: string;
  room_name: string;
  has_password: boolean;
  member_count: number;
  invited_by_email: string | null;
  status: "pending" | "accepted" | "declined";
  created_at: string;
  responded_at: string | null;
};

async function loadInvites() {
  return (must(await supabase().rpc("rm_my_invites")) ?? []) as Invite[];
}

const who = (email: string | null) => (email ? email.split("@")[0] : "Someone");

/** Rooms people invited you to by email. */
export function InvitesPage() {
  const router = useRouter();
  const { data, loading, error, reload } = useData(loadInvites, [], "invites");
  const [busy, setBusy] = useState<string | null>(null);

  async function respond(invite: Invite, accept: boolean) {
    setBusy(invite.id);
    const { error: e } = await supabase().rpc("rm_respond_invite", { p_invite: invite.id, p_accept: accept });
    setBusy(null);
    window.dispatchEvent(new Event(ROOMS_INVITES_CHANGED));
    if (e) {
      toast.error(roomError(e));
      return reload();
    }
    if (accept) {
      toast.success(`You joined ${invite.room_name}`);
      router.push(`/rooms?room=${invite.room_id}`);
    } else {
      toast.success("Invite declined");
      reload();
    }
  }

  const pending = (data ?? []).filter((i) => i.status === "pending");
  const earlier = (data ?? []).filter((i) => i.status !== "pending");

  return (
    <div className="max-w-3xl">
      <PageHeader title="Invites" description="Rooms people have invited you to. Accept to join, or decline to remove the invite." />
      {loading && <Loading />}
      {error && <ErrorBox message={error} />}
      {data && data.length === 0 && (
        <EmptyState icon={Mail} title="No invites">
          When someone invites your email to a room, it shows up here. You can also join a room with its 6-character code from My rooms.
        </EmptyState>
      )}
      {pending.length > 0 && (
        <section aria-labelledby="pending-title" className="mb-8">
          <h2 id="pending-title" className="mb-3 text-lg">Waiting for you ({pending.length})</h2>
          <ul className="grid gap-3">
            {pending.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-4 rounded-lg border-[1.5px] border-terracotta bg-card p-4">
                <div className="min-w-0 flex-1 basis-60">
                  <p className="flex items-center gap-2 text-lg font-bold">
                    {i.has_password && <LockKeyhole className="size-4 text-muted-foreground" aria-label="Has a password" />}
                    {i.room_name}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    <b className="text-ink">{who(i.invited_by_email)}</b> invited you · {formatDate(i.created_at)} · {i.member_count}{" "}
                    {i.member_count === 1 ? "member" : "members"}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" disabled={busy === i.id} onClick={() => respond(i, false)}>Decline</Button>
                  <Button disabled={busy === i.id} onClick={() => respond(i, true)}>{busy === i.id ? "Joining…" : "Accept & join"}</Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {earlier.length > 0 && (
        <section aria-labelledby="earlier-title">
          <h2 id="earlier-title" className="mb-3 text-lg">Earlier</h2>
          <ul className="divide-y divide-line rounded-lg border border-line bg-card">
            {earlier.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <b>{i.room_name}</b>
                  <span className="block text-sm text-muted-foreground">From {who(i.invited_by_email)} · {formatDate(i.created_at)}</span>
                </span>
                {i.status === "accepted" ? <Pill tone="ok" icon={Check}>Joined</Pill> : <Pill tone="neutral" icon={X}>Declined</Pill>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
