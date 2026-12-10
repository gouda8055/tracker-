"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldRow, Options, selectClass, showFormProblem } from "@/components/form";
import { TagPicker } from "@/components/tag-picker";
import { insertRow, updateRow } from "@/lib/db";
import { saveTags, type Lookups } from "@/lib/lookups";
import { phoneKey, splitPhones } from "@/lib/phone";
import { supabase } from "@/lib/supabase/client";
import { FOLLOW_UP_STATUSES, type ContactRow } from "@/lib/types";
import { cn } from "@/lib/utils";

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

const schema = z.object({
  full_name: z.string().trim().min(1, "Please enter the person's name."),
  company: z.string(),
  role: z.string(),
  phones: z.string().refine(
    (v) => splitPhones(v).every((p) => p.replace(/\D/g, "").length >= 6),
    "Each phone number needs at least 6 digits. Separate numbers with commas.",
  ),
  email: z.string().refine((v) => !v.trim() || z.email().safeParse(v.trim()).success, "This doesn't look like an email address."),
  website: z.string(),
  address: z.string(),
  gstin: z.string().refine((v) => !v.trim() || GSTIN_RE.test(v.trim().toUpperCase()), "A GSTIN has 15 characters, e.g. 29ABCDE1234F1Z5"),
  notes: z.string(),
  met_at_event_id: z.string(),
  follow_up_status: z.enum(FOLLOW_UP_STATUSES),
  next_follow_up_date: z.string(),
  next_step: z.string(),
});
export type ContactValues = z.infer<typeof schema>;
export type ContactPrefill = Partial<ContactValues> & { source?: ContactRow["source"] };

/** Is there already a contact with this email or one of these phone numbers? */
export function useContactDuplicates(email: string, phones: string, ignoreId?: string) {
  const [matches, setMatches] = useState<Pick<ContactRow, "id" | "full_name" | "company">[]>([]);
  const nothingToCheck = !email.trim() && !splitPhones(phones).some((p) => phoneKey(p).length >= 6);
  useEffect(() => {
    const keys = splitPhones(phones).map(phoneKey).filter((k) => k.length >= 6);
    const mail = email.trim().toLowerCase();
    if (!mail && !keys.length) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const { data } = await supabase().from("contacts").select("id,full_name,company,email,phones");
      const found = (data ?? []).filter(
        (c) =>
          c.id !== ignoreId &&
          ((mail && c.email?.toLowerCase() === mail) ||
            (c.phones as string[]).some((p) => keys.includes(phoneKey(p)))),
      );
      if (!cancelled) setMatches(found);
    }, 500);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [email, phones, ignoreId]);
  return nothingToCheck ? [] : matches;
}

export function ContactForm({
  contact,
  prefill,
  tagIds = [],
  lookups,
  lowConfidence = [],
  onSaved,
}: {
  contact?: ContactRow;
  prefill?: ContactPrefill;
  tagIds?: string[];
  lookups: Lookups;
  /** Fields the card scanner was unsure about: highlighted for checking. */
  lowConfidence?: (keyof ContactValues)[];
  onSaved?: (c: ContactRow) => void;
}) {
  const router = useRouter();
  const [tags, setTags] = useState<string[]>(tagIds);
  const { register, handleSubmit, watch, formState } = useForm<ContactValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      full_name: contact?.full_name ?? "",
      company: contact?.company ?? "",
      role: contact?.role ?? "",
      phones: contact?.phones.join(", ") ?? "",
      email: contact?.email ?? "",
      website: contact?.website ?? "",
      address: contact?.address ?? "",
      gstin: contact?.gstin ?? "",
      notes: contact?.notes ?? "",
      met_at_event_id: contact?.met_at_event_id ?? "",
      follow_up_status: contact?.follow_up_status ?? "New",
      next_follow_up_date: contact?.next_follow_up_date ?? "",
      next_step: contact?.next_step ?? "",
      ...prefill,
    },
  });
  const { errors, isSubmitting } = formState;
  const duplicates = useContactDuplicates(watch("email"), watch("phones"), contact?.id);
  const check = (name: keyof ContactValues) =>
    lowConfidence.includes(name) ? "border-amber bg-amber/10 ring-1 ring-amber" : "";
  const checkHint = (name: keyof ContactValues) => (lowConfidence.includes(name) ? "Please check — the scan wasn't sure" : undefined);

  async function onSubmit(values: ContactValues) {
    const row = {
      ...values,
      phones: splitPhones(values.phones),
      email: values.email.trim().toLowerCase(),
      gstin: values.gstin.trim().toUpperCase(),
      ...(contact ? {} : { source: prefill?.source ?? "manual" }),
    };
    const summary = `${contact ? "Updated" : "Added"} contact ${values.full_name}${values.company ? ` (${values.company})` : ""}`;
    const saved = contact
      ? await updateRow<ContactRow>("contacts", contact.id, row, { entity: "contact", summary })
      : await insertRow<ContactRow>("contacts", row, { entity: "contact", summary });
    if (!saved) return;
    await saveTags("contact", saved.id, tags, !contact);
    toast.success(contact ? "Contact saved" : `${values.full_name} added`);
    if (onSaved) onSaved(saved);
    else router.push(`/contacts/${saved.id}`);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit, showFormProblem)} className="grid max-w-2xl gap-4" noValidate>
      <Field label="Full name" error={errors.full_name?.message} hint={checkHint("full_name")}>
        {(p) => <Input {...p} className={check("full_name")} {...register("full_name")} autoFocus={!contact && !prefill} />}
      </Field>
      <FieldRow>
        <Field label="Company" hint={checkHint("company")}>
          {(p) => <Input {...p} className={check("company")} {...register("company")} />}
        </Field>
        <Field label="Role / title" hint={checkHint("role")}>
          {(p) => <Input {...p} className={check("role")} {...register("role")} />}
        </Field>
      </FieldRow>
      <FieldRow>
        <Field label="Phone numbers" error={errors.phones?.message} hint={checkHint("phones") ?? "Separate several numbers with commas"}>
          {(p) => <Input {...p} type="tel" className={check("phones")} {...register("phones")} />}
        </Field>
        <Field label="Email" error={errors.email?.message} hint={checkHint("email")}>
          {(p) => <Input {...p} type="email" className={check("email")} {...register("email")} />}
        </Field>
      </FieldRow>
      {duplicates.length > 0 && (
        <div role="alert" className="flex gap-2 rounded-lg border border-amber bg-amber/10 p-3 text-sm">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-ink" aria-hidden />
          <div>
            <strong>Possible duplicate.</strong> Same email or phone as:{" "}
            {duplicates.map((d, i) => (
              <span key={d.id}>
                {i > 0 && ", "}
                <Link className="underline" href={`/contacts/${d.id}`}>
                  {d.full_name}
                  {d.company ? ` (${d.company})` : ""}
                </Link>
              </span>
            ))}
          </div>
        </div>
      )}
      <FieldRow>
        <Field label="Website" hint={checkHint("website")}>
          {(p) => <Input {...p} className={check("website")} {...register("website")} />}
        </Field>
        <Field label="GSTIN" error={errors.gstin?.message} hint={checkHint("gstin")}>
          {(p) => <Input {...p} className={cn("uppercase", check("gstin"))} {...register("gstin")} />}
        </Field>
      </FieldRow>
      <Field label="Address" hint={checkHint("address")}>
        {(p) => <Textarea {...p} rows={2} className={check("address")} {...register("address")} />}
      </Field>
      <Field label="Met at event">
        {(p) => (
          <select {...p} className={selectClass} {...register("met_at_event_id")}>
            <Options items={lookups.events.map((e) => ({ value: e.id, label: e.name }))} empty="Not from an event" />
          </select>
        )}
      </Field>
      <FieldRow>
        <Field label="Follow-up status">
          {(p) => (
            <select {...p} className={selectClass} {...register("follow_up_status")}>
              <Options items={FOLLOW_UP_STATUSES} />
            </select>
          )}
        </Field>
        <Field label="Next follow-up date">{(p) => <Input {...p} type="date" {...register("next_follow_up_date")} />}</Field>
      </FieldRow>
      <Field label="Next step">{(p) => <Input {...p} {...register("next_step")} placeholder="e.g. Send product brochure" />}</Field>
      <Field label="Notes">{(p) => <Textarea {...p} rows={3} {...register("notes")} />}</Field>
      <Field label="Tags">{(p) => <TagPicker id={p.id} allTags={lookups.tags} value={tags} onChange={setTags} />}</Field>
      <div className="flex gap-2 pt-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : contact ? "Save changes" : "Save contact"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
