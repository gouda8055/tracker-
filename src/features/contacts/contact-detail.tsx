"use client";

import { safeHttpUrl } from "@/lib/safe";
import Link from "next/link";
import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Globe, Mail, MapPin, MessageCircle, Pencil, Phone, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Card, Detail, ErrorBox, Loading, Pill, SampleBadge } from "@/components/bits";
import { TagChips } from "@/components/tag-picker";
import { Field, FieldRow, Options, selectClass } from "@/components/form";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/lib/supabase/client";
import { must, useData } from "@/lib/use-data";
import { currentTagIds, loadLookups, nameMap } from "@/lib/lookups";
import { deleteWithUndo, friendlyError, logActivity } from "@/lib/db";
import { formatDate, todayISO } from "@/lib/format";
import { whatsappNumber } from "@/lib/phone";
import { CHANNELS, FOLLOW_UP_STATUSES, type ContactRow, type FollowUpStatus, type Interaction } from "@/lib/types";
import { STATUS_TONE } from "./contacts-page";

export function ContactDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, loading, error, reload } = useData(async () => {
    const db = supabase();
    const [found, interactions, lookups, tagIds] = await Promise.all([
      db.from("contacts").select("*").eq("id", id).maybeSingle(),
      db.from("interactions").select("*").eq("contact_id", id).order("date", { ascending: false }).order("created_at", { ascending: false }),
      loadLookups(),
      currentTagIds("contact", id),
    ]);
    const contact = must(found) as ContactRow | null;
    if (!contact) throw new Error("This contact was not found. It may have been deleted.");
    return { contact, interactions: must(interactions) as Interaction[], lookups, tagIds };
  }, [id]);

  if (loading) return <Loading />;
  if (error) return <ErrorBox message={error} />;
  if (!data) return null;
  const c = data.contact;
  const website = safeHttpUrl(c.website); // only http(s) links, never javascript: etc.

  async function remove() {
    const ok = await deleteWithUndo("contacts", c, { entity: "contact", label: c.full_name });
    if (ok) router.push("/contacts");
  }

  return (
    <>
      <PageHeader
        title={c.full_name}
        description={[c.role, c.company].filter(Boolean).join(" · ") || undefined}
        actions={
          <>
            <Link href={`/contacts/${id}/edit`} className={buttonVariants({ variant: "outline" })}>
              <Pencil aria-hidden /> Edit
            </Link>
            <Button variant="destructive" onClick={remove}>
              <Trash2 aria-hidden /> Delete
            </Button>
          </>
        }
      />

      {/* Quick actions */}
      <div className="mb-4 flex flex-wrap gap-2">
        {c.phones.map((p) => (
          <a key={`call-${p}`} href={`tel:${p.replace(/[^\d+]/g, "")}`} className={buttonVariants({ variant: "outline" })}>
            <Phone aria-hidden /> Call {p}
          </a>
        ))}
        {c.phones.map((p) => {
          const wa = whatsappNumber(p);
          return wa ? (
            <a key={`wa-${p}`} href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline" })}>
              <MessageCircle aria-hidden /> WhatsApp
              {c.phones.length > 1 ? ` ${p}` : ""}
            </a>
          ) : null;
        })}
        {c.email && (
          <a href={`mailto:${c.email}`} className={buttonVariants({ variant: "outline" })}>
            <Mail aria-hidden /> Email
          </a>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card title="Details" className="md:col-span-2">
          <dl className="grid gap-3 sm:grid-cols-2">
            <Detail label="Phone">{c.phones.join(", ")}</Detail>
            <Detail label="Email">{c.email}</Detail>
            <Detail label="Website">
              {website && (
                <a className="inline-flex items-center gap-1 underline" href={website} target="_blank" rel="noopener noreferrer">
                  <Globe className="size-4" aria-hidden /> {c.website}
                </a>
              )}
            </Detail>
            <Detail label="Address">
              {c.address && (
                <span className="inline-flex gap-1">
                  <MapPin className="mt-1 size-4 shrink-0" aria-hidden /> {c.address}
                </span>
              )}
            </Detail>
            <Detail label="GSTIN">{c.gstin}</Detail>
            <Detail label="Met at">
              {c.met_at_event_id && (
                <Link className="underline" href={`/events/${c.met_at_event_id}`}>
                  {nameMap(data.lookups.events)(c.met_at_event_id)}
                </Link>
              )}
            </Detail>
            <Detail label="Notes">{c.notes}</Detail>
            {data.tagIds.length > 0 && <Detail label="Tags"><TagChips ids={data.tagIds} allTags={data.lookups.tags} /></Detail>}
            <Detail label="Added">
              <span className="flex items-center gap-2">
                {formatDate(c.created_at)} {c.source === "card_scan" && <span className="text-sm text-muted-foreground">(from card scan)</span>}
                <SampleBadge show={c.is_sample} />
              </span>
            </Detail>
          </dl>
        </Card>
        <FollowUpPanel contact={c} onChange={reload} />
      </div>

      <section className="mt-8 grid gap-4 md:grid-cols-3">
        <div className="md:col-span-2">
          <h2 className="mb-3 text-xl font-semibold">Conversations</h2>
          {data.interactions.length === 0 ? (
            <p className="rounded-lg border border-dashed border-line bg-card p-4 text-muted-foreground">
              No calls or meetings logged yet. Add one on the right after you talk.
            </p>
          ) : (
            <ol className="relative grid gap-4 border-l-2 border-line pl-5">
              {data.interactions.map((i) => (
                <li key={i.id} className="relative">
                  <span className="absolute top-1.5 -left-[27px] size-3 rounded-full border-2 border-card bg-terracotta" aria-hidden />
                  <p className="text-sm text-muted-foreground">
                    {formatDate(i.date)} · <span className="capitalize">{i.channel}</span>
                  </p>
                  <p className="whitespace-pre-wrap">{i.summary}</p>
                  {i.next_step && <p className="text-sm"><strong>Next:</strong> {i.next_step}</p>}
                  <Button
                    variant="link"
                    className="h-auto min-h-8 px-0 text-brick"
                    onClick={() => deleteWithUndo("interactions", i, { entity: "contact", label: "conversation note", onChange: reload })}
                  >
                    Delete
                  </Button>
                </li>
              ))}
            </ol>
          )}
        </div>
        <AddInteraction contact={c} onAdded={reload} />
      </section>
    </>
  );
}

function FollowUpPanel({ contact, onChange }: { contact: ContactRow; onChange: () => void }) {
  const [status, setStatus] = useState<FollowUpStatus>(contact.follow_up_status);
  const [date, setDate] = useState(contact.next_follow_up_date ?? "");
  const [step, setStep] = useState(contact.next_step ?? "");
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase()
      .from("contacts")
      .update({ follow_up_status: status, next_follow_up_date: date || null, next_step: step.trim() || null })
      .eq("id", contact.id);
    setBusy(false);
    if (error) return toast.error(friendlyError(error));
    await logActivity("contact", contact.id, "updated", `Follow-up for ${contact.full_name}: ${status}${date ? ` on ${formatDate(date)}` : ""}`);
    toast.success("Follow-up saved");
    onChange();
  }

  return (
    <Card title="Follow-up">
      <div className="mb-3">
        <Pill tone={STATUS_TONE[contact.follow_up_status]}>{contact.follow_up_status}</Pill>
      </div>
      <form onSubmit={save} className="grid gap-3">
        <Field label="Status">
          {(p) => (
            <select {...p} className={selectClass} value={status} onChange={(e) => setStatus(e.target.value as FollowUpStatus)}>
              <Options items={FOLLOW_UP_STATUSES} />
            </select>
          )}
        </Field>
        <Field label="Next follow-up date">{(p) => <Input {...p} type="date" value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
        <Field label="Next step">{(p) => <Input {...p} value={step} onChange={(e) => setStep(e.target.value)} />}</Field>
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save follow-up"}
        </Button>
      </form>
    </Card>
  );
}

function AddInteraction({ contact, onAdded }: { contact: ContactRow; onAdded: () => void }) {
  const [date, setDate] = useState(todayISO());
  const [channel, setChannel] = useState<(typeof CHANNELS)[number]>("call");
  const [summary, setSummary] = useState("");
  const [nextStep, setNextStep] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!summary.trim()) {
      setError("Write a short note about what you discussed.");
      return;
    }
    setError("");
    setBusy(true);
    const { error: err } = await supabase().from("interactions").insert({
      contact_id: contact.id,
      date,
      channel,
      summary: summary.trim(),
      next_step: nextStep.trim() || null,
    });
    if (!err && nextStep.trim()) {
      await supabase().from("contacts").update({ next_step: nextStep.trim() }).eq("id", contact.id);
    }
    setBusy(false);
    if (err) return toast.error(friendlyError(err));
    await logActivity("contact", contact.id, "updated", `Logged ${channel} with ${contact.full_name}`);
    toast.success("Conversation saved");
    setSummary("");
    setNextStep("");
    onAdded();
  }

  return (
    <Card title="Log a conversation">
      <form onSubmit={add} className="grid gap-3" noValidate>
        <FieldRow>
          <Field label="Date">{(p) => <Input {...p} type="date" value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
          <Field label="How">
            {(p) => (
              <select {...p} className={selectClass} value={channel} onChange={(e) => setChannel(e.target.value as typeof channel)}>
                <Options
                  items={CHANNELS.map((c) => ({ value: c, label: c === "WhatsApp" ? "WhatsApp" : c.charAt(0).toUpperCase() + c.slice(1) }))}
                />
              </select>
            )}
          </Field>
        </FieldRow>
        <Field label="What did you discuss?" error={error}>
          {(p) => <Textarea {...p} rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} />}
        </Field>
        <Field label="Next step (optional)">{(p) => <Input {...p} value={nextStep} onChange={(e) => setNextStep(e.target.value)} />}</Field>
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save conversation"}
        </Button>
      </form>
    </Card>
  );
}
