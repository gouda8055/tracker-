"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldRow, MONEY_RE, Options, selectClass, toNumberOrNull, showFormProblem } from "@/components/form";
import { TagPicker } from "@/components/tag-picker";
import { insertRow, updateRow } from "@/lib/db";
import { formatDate, todayISO } from "@/lib/format";
import { saveTags, type Lookups } from "@/lib/lookups";
import type { EventRow } from "@/lib/types";

const schema = z
  .object({
    name: z.string().trim().min(1, "Please give the event a name."),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the start date"),
    end_date: z.string(),
    location: z.string(),
    organizer: z.string(),
    cost_inr: z.string().refine((v) => !v.trim() || MONEY_RE.test(v.replace(/,/g, "")), "Enter an amount like 1500"),
    purpose: z.string(),
    notes: z.string(),
    project_id: z.string(),
    attended: z.enum(["yes", "no", "unknown"]),
    reminder_at: z.string(),
  })
  .refine((v) => !v.end_date || v.end_date >= v.start_date, {
    path: ["end_date"],
    message: "The end date can't be before the start date.",
  });
type Values = z.infer<typeof schema>;

/** "2026-12-08T09:30:00+05:30" → "2026-12-08T09:30" for the date-time box (India time). */
function toLocalInput(value: string | null) {
  if (!value) return "";
  const d = new Date(value);
  const ist = new Date(d.getTime() + 5.5 * 3600 * 1000);
  return ist.toISOString().slice(0, 16);
}

export function EventForm({ event, tagIds = [], lookups }: { event?: EventRow; tagIds?: string[]; lookups: Lookups }) {
  const router = useRouter();
  const [tags, setTags] = useState<string[]>(tagIds);
  const { register, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: event?.name ?? "",
      start_date: event?.start_date ?? todayISO(),
      end_date: event?.end_date ?? "",
      location: event?.location ?? "",
      organizer: event?.organizer ?? "",
      cost_inr: event?.cost_inr?.toString() ?? "",
      purpose: event?.purpose ?? "",
      notes: event?.notes ?? "",
      project_id: event?.project_id ?? "",
      attended: event?.attended ?? "unknown",
      reminder_at: toLocalInput(event?.reminder_at ?? null),
    },
  });
  const { errors, isSubmitting } = formState;

  async function onSubmit(values: Values) {
    const row = {
      ...values,
      cost_inr: toNumberOrNull(values.cost_inr),
      // The date-time box is India time
      reminder_at: values.reminder_at ? `${values.reminder_at}:00+05:30` : null,
    };
    const summary = `${event ? "Updated" : "Added"} event ${values.name} (${formatDate(values.start_date)})`;
    const saved = event
      ? await updateRow<EventRow>("events", event.id, row, { entity: "event", summary })
      : await insertRow<EventRow>("events", row, { entity: "event", summary });
    if (!saved) return;
    await saveTags("event", saved.id, tags, !event);
    toast.success(event ? "Event saved" : "Event added");
    router.push(`/events/${saved.id}`);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit, showFormProblem)} className="grid max-w-2xl gap-4" noValidate>
      <Field label="Event name" error={errors.name?.message}>
        {(p) => <Input {...p} {...register("name")} autoFocus={!event} />}
      </Field>
      <FieldRow>
        <Field label="Start date" error={errors.start_date?.message}>
          {(p) => <Input {...p} type="date" {...register("start_date")} />}
        </Field>
        <Field label="End date (if more than one day)" error={errors.end_date?.message}>
          {(p) => <Input {...p} type="date" {...register("end_date")} />}
        </Field>
      </FieldRow>
      <FieldRow>
        <Field label="Location">{(p) => <Input {...p} {...register("location")} />}</Field>
        <Field label="Organiser">{(p) => <Input {...p} {...register("organizer")} />}</Field>
      </FieldRow>
      <FieldRow>
        <Field label="Ticket / entry cost (₹)" error={errors.cost_inr?.message}>
          {(p) => <Input {...p} inputMode="decimal" {...register("cost_inr")} />}
        </Field>
        <Field label="Project">
          {(p) => (
            <select {...p} className={selectClass} {...register("project_id")}>
              <Options items={lookups.projects.map((x) => ({ value: x.id, label: x.name }))} empty="No project" />
            </select>
          )}
        </Field>
      </FieldRow>
      <Field label="Why are you going?">{(p) => <Input {...p} {...register("purpose")} placeholder="e.g. meet printing vendors" />}</Field>
      <FieldRow>
        <Field label="Did you go?">
          {(p) => (
            <select {...p} className={selectClass} {...register("attended")}>
              <Options
                items={[
                  { value: "unknown", label: "Not yet / not sure" },
                  { value: "yes", label: "Yes, I went" },
                  { value: "no", label: "No, I didn't go" },
                ]}
              />
            </select>
          )}
        </Field>
        <Field label="Reminder (optional)" hint="Use “Add to phone calendar” on the event page to get an alert">
          {(p) => <Input {...p} type="datetime-local" {...register("reminder_at")} />}
        </Field>
      </FieldRow>
      <Field label="Notes">{(p) => <Textarea {...p} rows={3} {...register("notes")} />}</Field>
      <Field label="Tags">{(p) => <TagPicker id={p.id} allTags={lookups.tags} value={tags} onChange={setTags} />}</Field>
      <div className="flex gap-2 pt-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : event ? "Save changes" : "Add event"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
