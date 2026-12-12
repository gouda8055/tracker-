"use client";

import { useParams, useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { ErrorBox, Loading } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, MONEY_RE, showFormProblem, toNumberOrNull } from "@/components/form";
import { insertRow, updateRow } from "@/lib/db";
import { supabase } from "@/lib/supabase/client";
import { must, useData } from "@/lib/use-data";
import type { Property } from "@/lib/types";

const schema = z.object({
  name: z.string().trim().min(1, "Please give the property a name, like “Flat 2B, Jayanagar”."),
  address: z.string(),
  monthly_rent_inr: z
    .string()
    .refine((v) => !v.trim() || (MONEY_RE.test(v.replace(/,/g, "")) && Number(v.replace(/,/g, "")) > 0), "Enter an amount like 15000"),
  notes: z.string(),
});
type Values = z.infer<typeof schema>;

export function PropertyEditor({ edit = false }: { edit?: boolean }) {
  const params = useParams<{ id?: string }>();
  const id = edit ? params.id : undefined;
  const { data, loading, error } = useData(async () => {
    if (!id) return { property: undefined };
    const property = must(await supabase().from("properties").select("*").eq("id", id).maybeSingle()) as Property | null;
    if (!property) throw new Error("This property was not found.");
    return { property };
  }, [id]);

  return (
    <>
      <PageHeader title={edit ? "Edit property" : "New property"} />
      {loading && <Loading />}
      {error && <ErrorBox message={error} />}
      {data && <PropertyForm key={data.property?.id ?? "new"} property={data.property} />}
    </>
  );
}

function PropertyForm({ property }: { property?: Property }) {
  const router = useRouter();
  const { register, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: property?.name ?? "",
      address: property?.address ?? "",
      monthly_rent_inr: property?.monthly_rent_inr?.toString() ?? "",
      notes: property?.notes ?? "",
    },
  });
  const { errors, isSubmitting } = formState;

  async function onSubmit(values: Values) {
    const row = { ...values, monthly_rent_inr: toNumberOrNull(values.monthly_rent_inr) };
    const summary = `${property ? "Updated" : "Added"} property ${values.name}`;
    const saved = property
      ? await updateRow<Property>("properties", property.id, row, { entity: "property", summary })
      : await insertRow<Property>("properties", row, { entity: "property", summary });
    if (!saved) return;
    toast.success(property ? "Property saved" : "Property added. Now add the tenant.");
    router.push(`/reminders/rent/properties/${saved.id}`);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit, showFormProblem)} className="grid max-w-2xl gap-4" noValidate>
      <Field label="Property name" error={errors.name?.message}>
        {(p) => <Input {...p} {...register("name")} autoFocus={!property} />}
      </Field>
      <Field label="Address">{(p) => <Textarea {...p} rows={2} {...register("address")} />}</Field>
      <Field
        label="Usual monthly rent (₹)"
        error={errors.monthly_rent_inr?.message}
        hint="Used to fill in new leases. Each lease keeps its own rent."
      >
        {(p) => <Input {...p} inputMode="decimal" {...register("monthly_rent_inr")} />}
      </Field>
      <Field label="Notes">{(p) => <Textarea {...p} rows={3} {...register("notes")} />}</Field>
      <div className="flex gap-2 pt-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : property ? "Save changes" : "Add property"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
