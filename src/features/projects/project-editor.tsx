"use client";

import { useParams } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { ErrorBox, Loading } from "@/components/bits";
import { supabase } from "@/lib/supabase/client";
import { must, useData } from "@/lib/use-data";
import { currentTagIds, loadLookups } from "@/lib/lookups";
import type { Project } from "@/lib/types";
import { ProjectForm } from "./project-form";

export function ProjectEditor({ edit = false }: { edit?: boolean }) {
  const params = useParams<{ id?: string }>();
  const id = edit ? params.id : undefined;
  const { data, loading, error } = useData(async () => {
    const lookups = await loadLookups();
    if (!id) return { lookups, project: undefined, tagIds: [] };
    const project = must(await supabase().from("projects").select("*").eq("id", id).maybeSingle()) as Project | null;
    if (!project) throw new Error("This project was not found.");
    return { lookups, project, tagIds: await currentTagIds("project", id) };
  }, [id]);

  return (
    <>
      <PageHeader title={edit ? "Edit project" : "New project"} />
      {loading && <Loading />}
      {error && <ErrorBox message={error} />}
      {data && <ProjectForm key={data.project?.id ?? "new"} project={data.project} tagIds={data.tagIds} allTags={data.lookups.tags} />}
    </>
  );
}
