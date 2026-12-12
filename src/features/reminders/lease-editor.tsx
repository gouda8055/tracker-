"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { ErrorBox, Loading } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldRow, MONEY_RE, Options, selectClass, showFormProblem, toNumberOrNull } from "@/components/form";
import { friendlyError, insertRow, logActivity, updateRow } from "@/lib/db";
import { supabase } from "@/lib/supabase/client";
import { must, useData } from "@/lib/use-data";
import { formatINR, todayISO } from "@/lib/format";
import type { ContactRow, Lease, Property } from "@/lib/types";
import { ordinal } from "./logic";
import { generateRent } from "./queries";

const NEW = "__new";
const money = (required: boolean) =>
  z.string().refine((v) => {
    const t = v.replace(/,/g, "").trim();
    if (!t) return !required;
    return MONEY_RE.test(t) && (required ? Number(t) > 0 : true);
  }, "Enter an amount like 15000");

const schema = z
  .object({
    contact_id: z.string().min(1, "Pick the tenant, or choose “New person”."),
    new_name: z.string(),
    new_phone: z.string(),
    start_date: z.string().min(1, "Pick the date the lease starts."),
    end_date: z.string(),
    monthly_rent_inr: money(true),
    deposit_inr: money(false),
    due_day: z.string(),
    notes: z.string(),
  })
  .refine((v) => v.contact_id !== NEW || v.new_name.trim().length > 0, {
    path: ["new_name"],
    message: "Enter the tenant's name.",
  })
  .refine((v) => !v.end_date || v.end_date >= v.start_date, {
    path: ["end_date"],
    message: "The end date can't be before the start date.",
  });
type Values = z.infer<typeof schema>;

/** New lease for a property (/reminders/rent/properties/[id]/leases/new) or edit one (/reminders/rent/leases/[id]/edit). */
export function LeaseEditor({ edit = false }: { edit?: boolean }) {
  const params = useParams<{ id: string }>();
  const { data, loading, error } = useData(async () => {
    const db = supabase();
    let lease: Lease | undefined;
    let propertyId = params.id;
    if (edit) {
      lease = (must(await db.from("leases").select("*").eq("id", params.id).maybeSingle()) as Lease | null) ?? undefined;
      if (!lease) throw new Error("This lease was not found.");
      propertyId = lease.property_id;
    }
    const property = must(await db.from("properties").select("*").eq("id", propertyId).maybeSingle()) as Property | null;
    if (!property) throw new Error("This property was not found.");
    const contacts = must(await db.from("contacts").select("id,full_name,company").order("full_name")) as Pick<
      ContactRow,
      "id" | "full_name" | "company"
    >[];
    return { lease, property, contacts };
  }, [edit, params.id]);

  return (
    <>
      <PageHeader title={edit ? "Edit lease" : "Add tenant"} description={data?.property.name} />
      {loading && <Loading />}
      {error && <ErrorBox message={error} />}
      {data && <LeaseForm key={data.lease?.id ?? "new"} {...data} />}
    </>
  );
}

function LeaseForm({
  lease,
  property,
  contacts,
}: {
  lease?: Lease;
  property: Property;
  contacts: Pick<ContactRow, "id" | "full_name" | "company">[];
}) {
  const router = useRouter();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { register, handleSubmit, watch, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      contact_id: lease ? (lease.contact_id ?? "") : contacts.length ? "" : NEW,
      new_name: "",
      new_phone: "",
      start_date: lease?.start_date ?? todayISO(),
      end_date: lease?.end_date ?? "",
      monthly_rent_inr: (lease?.monthly_rent_inr ?? property.monthly_rent_inr)?.toString() ?? "",
      deposit_inr: lease?.deposit_inr?.toString() ?? "",
      due_day: String(lease?.due_day ?? 5),
      notes: lease?.notes ?? "",
    },
  });
  const { errors, isSubmitting } = formState;
  const isNew = watch("contact_id") === NEW;
  const back = `/reminders/rent/properties/${property.id}`;

  async function onSubmit(values: Values) {
    let contactId = values.contact_id;
    if (contactId === NEW) {
      const phone = values.new_phone.trim();
      const created = await insertRow<ContactRow>(
        "contacts",
        { full_name: values.new_name, phones: phone ? [phone] : [], notes: `Tenant at ${property.name}` },
        { entity: "contact", summary: `Added contact ${values.new_name.trim()} (tenant)` },
      );
      if (!created) return;
      contactId = created.id;
    }
    const row = {
      property_id: property.id,
      contact_id: contactId,
      start_date: values.start_date,
      end_date: values.end_date,
      monthly_rent_inr: toNumberOrNull(values.monthly_rent_inr),
      deposit_inr: toNumberOrNull(values.deposit_inr),
      due_day: Number(values.due_day),
      notes: values.notes,
    };
    const summary = `${lease ? "Updated" : "Added"} lease at ${property.name} (${formatINR(row.monthly_rent_inr)} a month)`;
    const saved = lease
      ? await updateRow<Lease>("leases", lease.id, row, { entity: "lease", summary })
      : await insertRow<Lease>("leases", row, { entity: "lease", summary });
    if (!saved) return;
    try {
      await generateRent();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update the rent months.");
    }
    toast.success(lease ? "Lease saved" : "Tenant added. Rent months are ready to mark paid.");
    router.push(back);
  }

  async function remove() {
    if (!lease) return;
    const { error } = await supabase().from("leases").delete().eq("id", lease.id);
    if (error) {
      toast.error(friendlyError(error));
      return;
    }
    await logActivity("lease", lease.id, "deleted", `Deleted a lease at ${property.name}`);
    toast.success("Lease deleted");
    setConfirmDelete(false);
    router.push(back);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit, showFormProblem)} className="grid max-w-2xl gap-4" noValidate>
      <Field label="Tenant" error={errors.contact_id?.message} hint="Tenants are kept in your contacts.">
        {(p) => (
          <select {...p} className={selectClass} {...register("contact_id")}>
            <Options
              empty="Pick a contact…"
              items={[
                ...contacts.map((c) => ({ value: c.id, label: c.company ? `${c.full_name} (${c.company})` : c.full_name })),
                { value: NEW, label: "+ New person (not in contacts yet)" },
              ]}
            />
          </select>
        )}
      </Field>
      {isNew && (
        <FieldRow>
          <Field label="Tenant's name" error={errors.new_name?.message}>
            {(p) => <Input {...p} {...register("new_name")} autoComplete="off" />}
          </Field>
          <Field label="Phone" hint="Optional">
            {(p) => <Input {...p} type="tel" inputMode="tel" {...register("new_phone")} />}
          </Field>
        </FieldRow>
      )}
      <FieldRow>
        <Field label="Lease starts" error={errors.start_date?.message}>
          {(p) => <Input {...p} type="date" {...register("start_date")} />}
        </Field>
        <Field label="Lease ends" error={errors.end_date?.message} hint="Leave empty if it carries on. Set it when the tenant leaves.">
          {(p) => <Input {...p} type="date" {...register("end_date")} />}
        </Field>
      </FieldRow>
      <FieldRow>
        <Field label="Monthly rent (₹)" error={errors.monthly_rent_inr?.message} hint={lease ? "A new amount applies to months not created yet." : undefined}>
          {(p) => <Input {...p} inputMode="decimal" {...register("monthly_rent_inr")} />}
        </Field>
        <Field label="Deposit (₹)" error={errors.deposit_inr?.message} hint="Optional">
          {(p) => <Input {...p} inputMode="decimal" {...register("deposit_inr")} />}
        </Field>
      </FieldRow>
      <Field label="Rent is due on" hint="If a month is shorter, the last day of that month is used.">
        {(p) => (
          <select {...p} className={selectClass} {...register("due_day")}>
            <Options items={Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), label: `the ${ordinal(i + 1)} of each month` }))} />
          </select>
        )}
      </Field>
      <Field label="Notes">{(p) => <Textarea {...p} rows={3} {...register("notes")} />}</Field>
      <div className="flex flex-wrap gap-2 pt-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : lease ? "Save changes" : "Add tenant"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          Cancel
        </Button>
        {lease && (
          <Button type="button" variant="destructive" className="ml-auto" onClick={() => setConfirmDelete(true)}>
            <Trash2 aria-hidden /> Delete lease
          </Button>
        )}
      </div>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-xl">Delete this lease?</DialogTitle>
            <DialogDescription>
              Its rent history here is deleted too. Rent already saved in your income stays there. If the tenant has only
              moved out, set “Lease ends” instead. This can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setConfirmDelete(false)}>
              Keep it
            </Button>
            <Button type="button" variant="destructive" onClick={remove}>
              <Trash2 aria-hidden /> Delete lease
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  );
}
