"use client";

import { useParams, useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { ErrorBox, Loading } from "@/components/bits";
import { supabase } from "@/lib/supabase/client";
import { must, useData } from "@/lib/use-data";
import { currentTagIds, loadLookups } from "@/lib/lookups";
import type { ContactRow } from "@/lib/types";
import { ContactForm } from "./contact-form";

export function ContactEditor({ edit = false }: { edit?: boolean }) {
  const params = useParams<{ id?: string }>();
  const search = useSearchParams();
  const eventId = search.get("event") ?? "";
  const id = edit ? params.id : undefined;
  const { data, loading, error } = useData(async () => {
    const lookups = await loadLookups();
    if (!id) return { lookups, contact: undefined, tagIds: [] };
    const contact = must(await supabase().from("contacts").select("*").eq("id", id).maybeSingle()) as ContactRow | null;
    if (!contact) throw new Error("This contact was not found.");
    return { lookups, contact, tagIds: await currentTagIds("contact", id) };
  }, [id]);

  return (
    <>
      <PageHeader title={edit ? "Edit contact" : "Add contact"} description={edit ? undefined : "Type in a person's details."} />
      {loading && <Loading />}
      {error && <ErrorBox message={error} />}
      {data && (
        <ContactForm
          key={data.contact?.id ?? "new"}
          contact={data.contact}
          tagIds={data.tagIds}
          lookups={data.lookups}
          prefill={!edit && eventId ? { met_at_event_id: eventId } : undefined}
        />
      )}
    </>
  );
}
