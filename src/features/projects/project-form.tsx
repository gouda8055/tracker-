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
import { formatINR } from "@/lib/format";
import { saveTags } from "@/lib/lookups";
import { PROJECT_STATUSES, type Project } from "@/lib/types";

const schema = z.object({
  name: z.string().trim().min(1, "Please give the project a name."),
  client_org: z.string(),
  budget_inr: z.string().refine((v) => !v.trim() || MONEY_RE.test(v.replace(/,/g, "")), "Enter an amount like 50000"),
  status: z.enum(PROJECT_STATUSES),
  notes: z.string(),
});
type Values = z.infer<typeof schema>;

export function ProjectForm({
  project,
  tagIds = [],
  allTags,
}: {
  project?: Project;
  tagIds?: string[];
  allTags: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [tags, setTags] = useState<string[]>(tagIds);
  const { register, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: project?.name ?? "",
      client_org: project?.client_org ?? "",
      budget_inr: project?.budget_inr?.toString() ?? "",
      status: project?.status ?? "Active",
      notes: project?.notes ?? "",
    },
  });
  const { errors, isSubmitting } = formState;

  async function onSubmit(values: Values) {
    const row = { ...values, budget_inr: toNumberOrNull(values.budget_inr) };
    const summary = `${project ? "Updated" : "Added"} project ${values.name}${row.budget_inr ? ` (budget ${formatINR(row.budget_inr)})` : ""}`;
    const saved = project
      ? await updateRow<Project>("projects", project.id, row, { entity: "project", summary })
      : await insertRow<Project>("projects", row, { entity: "project", summary });
    if (!saved) return;
    await saveTags("project", saved.id, tags, !project);
    toast.success(project ? "Project saved" : "Project added");
    router.push(`/projects/${saved.id}`);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit, showFormProblem)} className="grid max-w-2xl gap-4" noValidate>
      <Field label="Project name" error={errors.name?.message}>
        {(p) => <Input {...p} {...register("name")} autoFocus={!project} />}
      </Field>
      <FieldRow>
        <Field label="Client / organisation">{(p) => <Input {...p} {...register("client_org")} />}</Field>
        <Field label="Budget (₹)" error={errors.budget_inr?.message} hint="Leave empty if there is no budget">
          {(p) => <Input {...p} inputMode="decimal" {...register("budget_inr")} />}
        </Field>
      </FieldRow>
      <Field label="Status">
        {(p) => (
          <select {...p} className={selectClass} {...register("status")}>
            <Options items={PROJECT_STATUSES} />
          </select>
        )}
      </Field>
      <Field label="Notes">{(p) => <Textarea {...p} rows={3} {...register("notes")} />}</Field>
      <Field label="Tags">{(p) => <TagPicker id={p.id} allTags={allTags} value={tags} onChange={setTags} />}</Field>
      <div className="flex gap-2 pt-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : project ? "Save changes" : "Add project"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
