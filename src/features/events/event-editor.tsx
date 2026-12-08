"use client";

import { useParams } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { ErrorBox, Loading } from "@/components/bits";
import { supabase } from "@/lib/supabase/client";
import { must, useData } from "@/lib/use-data";
import { currentTagIds, loadLookups } from "@/lib/lookups";
import type { EventRow } from "@/lib/types";
import { EventForm } from "./event-form";

export function EventEditor({ edit = false }: { edit?: boolean }) {
  const params = useParams<{ id?: string }>();
  const id = edit ? params.id : undefined;
  const { data, loading, error } = useData(async () => {
    const lookups = await loadLookups();
    if (!id) return { lookups, event: undefined, tagIds: [] };
    const event = must(await supabase().from("events").select("*").eq("id", id).maybeSingle()) as EventRow | null;
    if (!event) throw new Error("This event was not found.");
    return { lookups, event, tagIds: await currentTagIds("event", id) };
  }, [id]);

  return (
    <>
      <PageHeader title={edit ? "Edit event" : "Add event"} description={edit ? undefined : "Something you will attend."} />
      {loading && <Loading />}
      {error && <ErrorBox message={error} />}
      {data && <EventForm key={data.event?.id ?? "new"} event={data.event} tagIds={data.tagIds} lookups={data.lookups} />}
    </>
  );
}
