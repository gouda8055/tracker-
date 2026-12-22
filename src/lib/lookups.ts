"use client";

// Lists used to fill dropdowns: projects, categories, events and tags.

import { supabase } from "@/lib/supabase/client";
import { escapeLike } from "@/lib/safe";
import { useData, must } from "@/lib/use-data";
import type { Category, EntityType, EventRow, Project, Tag } from "@/lib/types";

export type Lookups = {
  projects: Pick<Project, "id" | "name" | "budget_inr" | "status">[];
  categories: Pick<Category, "id" | "name" | "colour">[];
  events: Pick<EventRow, "id" | "name" | "start_date">[];
  tags: Pick<Tag, "id" | "name">[];
};

export async function loadLookups(): Promise<Lookups> {
  const db = supabase();
  const [projects, categories, events, tags] = await Promise.all([
    db.from("projects").select("id,name,budget_inr,status").order("name"),
    db.from("categories").select("id,name,colour").order("name"),
    db.from("events").select("id,name,start_date").order("start_date", { ascending: false }),
    db.from("tags").select("id,name").order("name"),
  ]);
  return {
    projects: must(projects) ?? [],
    categories: must(categories) ?? [],
    events: must(events) ?? [],
    tags: must(tags) ?? [],
  };
}

export function useLookups() {
  return useData(loadLookups, []);
}

/** Makes a quick "id → name" finder. */
export function nameMap<T extends { id: string; name: string }>(rows: T[] | undefined) {
  const map = new Map((rows ?? []).map((r) => [r.id, r.name]));
  return (id: string | null | undefined) => (id ? (map.get(id) ?? "") : "");
}

// ---------- Tags ----------

/** Ids of the records of one kind that carry a tag (for "filter by tag"). */
export async function idsWithTag(entityType: EntityType, tagId: string): Promise<string[]> {
  const { data } = await supabase()
    .from("entity_tags")
    .select("entity_id")
    .eq("entity_type", entityType)
    .eq("tag_id", tagId);
  return (data ?? []).map((r) => r.entity_id as string);
}

/** Tag ids per record, for showing tag chips in lists. `allTags`: your tags; none = nothing to look up. */
export async function tagsFor(entityType: EntityType, ids: string[], allTags: unknown[]): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>();
  if (!ids.length || !allTags.length) return map;
  const { data } = await supabase()
    .from("entity_tags")
    .select("entity_id,tag_id")
    .eq("entity_type", entityType)
    .in("entity_id", ids.slice(0, 500));
  for (const row of data ?? []) {
    const list = map.get(row.entity_id) ?? [];
    list.push(row.tag_id);
    map.set(row.entity_id, list);
  }
  return map;
}

/** Makes a record carry exactly these tags. */
export async function saveTags(entityType: EntityType, entityId: string, tagIds: string[], isNew = false) {
  const db = supabase();
  if (isNew) {
    // A brand-new record has no tags yet: just add the chosen ones (nothing to do if none)
    if (tagIds.length) {
      await db
        .from("entity_tags")
        .insert(tagIds.map((tag_id) => ({ tag_id, entity_type: entityType, entity_id: entityId })));
    }
    return;
  }
  const { data: current } = await db
    .from("entity_tags")
    .select("id,tag_id")
    .eq("entity_type", entityType)
    .eq("entity_id", entityId);
  const have = new Set((current ?? []).map((r) => r.tag_id as string));
  const want = new Set(tagIds);
  const toRemove = (current ?? []).filter((r) => !want.has(r.tag_id)).map((r) => r.id as string);
  const toAdd = tagIds.filter((id) => !have.has(id));
  if (toRemove.length) await db.from("entity_tags").delete().in("id", toRemove);
  if (toAdd.length) {
    await db
      .from("entity_tags")
      .insert(toAdd.map((tag_id) => ({ tag_id, entity_type: entityType, entity_id: entityId })));
  }
}

export async function currentTagIds(entityType: EntityType, entityId: string): Promise<string[]> {
  const { data } = await supabase()
    .from("entity_tags")
    .select("tag_id")
    .eq("entity_type", entityType)
    .eq("entity_id", entityId);
  return (data ?? []).map((r) => r.tag_id as string);
}

/** Finds a tag by name, or creates it. */
export async function getOrCreateTag(name: string): Promise<Pick<Tag, "id" | "name"> | null> {
  const clean = name.trim();
  if (!clean) return null;
  const db = supabase();
  const { data: existing } = await db.from("tags").select("id,name").ilike("name", escapeLike(clean)).limit(1);
  if (existing?.length) return existing[0];
  const { data, error } = await db.from("tags").insert({ name: clean }).select("id,name").single();
  if (error) return null;
  return data;
}
