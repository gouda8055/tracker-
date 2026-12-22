"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Pencil, Plus, Tags, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { Card, ErrorBox, Loading, SampleBadge } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase/client";
import { useData, must } from "@/lib/use-data";
import { friendlyError, logActivity } from "@/lib/db";
import { getOrCreateTag } from "@/lib/lookups";
import type { EntityType, Tag } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Where each kind of record is listed, filtered by a tag. */
const LIST_FOR: Record<EntityType, { label: string; href: (tagId: string) => string }> = {
  project: { label: "Projects", href: (t) => `/projects?tag=${t}` },
  expense: { label: "Expenses", href: (t) => `/money?tag=${t}` },
  income: { label: "Income", href: (t) => `/money?tab=income&tag=${t}` },
  event: { label: "Events", href: (t) => `/events?tag=${t}` },
  contact: { label: "Contacts", href: (t) => `/contacts?tag=${t}` },
};

type Usage = Record<string, Partial<Record<EntityType, number>>>;

async function loadTags() {
  const db = supabase();
  const [tags, links] = await Promise.all([
    db.from("tags").select("*").order("name"),
    db.from("entity_tags").select("tag_id,entity_type"),
  ]);
  const usage: Usage = {};
  for (const l of must(links) ?? []) {
    const u = (usage[l.tag_id] ??= {});
    const kind = l.entity_type as EntityType;
    u[kind] = (u[kind] ?? 0) + 1;
  }
  return { tags: (must(tags) ?? []) as Tag[], usage };
}

export function TagsPage() {
  const highlight = useSearchParams().get("tag");
  const { data, loading, error, reload } = useData(loadTags, [], "tags");
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const tag = await getOrCreateTag(newName);
    if (!tag) return toast.error("Could not add that tag.");
    setNewName("");
    toast.success(`Tag “${tag.name}” is ready`);
    reload();
  }

  async function rename(tag: Tag) {
    const name = editName.trim();
    if (!name || name === tag.name) return setEditing(null);
    const { error } = await supabase().from("tags").update({ name }).eq("id", tag.id);
    if (error) return toast.error(friendlyError(error));
    await logActivity("tag", tag.id, "updated", `Renamed tag “${tag.name}” to “${name}”`);
    setEditing(null);
    toast.success("Tag renamed");
    reload();
  }

  async function remove(tag: Tag) {
    const db = supabase();
    // Keep the links so Undo can put everything back
    const { data: links } = await db.from("entity_tags").select("*").eq("tag_id", tag.id);
    const { error } = await db.from("tags").delete().eq("id", tag.id);
    if (error) return toast.error(friendlyError(error));
    await logActivity("tag", tag.id, "deleted", `Deleted tag “${tag.name}”`);
    reload();
    toast.success(`Deleted tag “${tag.name}”`, {
      action: {
        label: "Undo",
        onClick: async () => {
          await db.from("tags").insert(tag);
          if (links?.length) await db.from("entity_tags").insert(links);
          await logActivity("tag", tag.id, "restored", `Restored tag “${tag.name}”`);
          reload();
        },
      },
    });
  }

  return (
    <>
      <PageHeader title="Tags" description="Short labels you can put on projects, money, events and people." />

      <Card className="mb-6">
        <form onSubmit={add} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Label htmlFor="new-tag">New tag</Label>
            <Input id="new-tag" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Bengaluru trip" />
          </div>
          <Button type="submit" disabled={!newName.trim()}>
            <Plus aria-hidden /> Add tag
          </Button>
        </form>
        <p className="mt-2 text-sm text-muted-foreground">
          You can also create tags straight from any form, in its “Tags” box.
        </p>
      </Card>

      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorBox message={error} />
      ) : !data?.tags.length ? (
        <EmptyState icon={Tags} title="No tags yet">
          Add one above, e.g. “Client A”, “Conference” or “Reimburse”. Then filter any list by it.
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-3">
          {data.tags.map((tag) => {
            const usage = data.usage[tag.id] ?? {};
            const total = Object.values(usage).reduce((a, b) => a + (b ?? 0), 0);
            return (
              <li key={tag.id}>
                <Card className={cn(highlight === tag.id && "border-terracotta")}>
                  {editing === tag.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        rename(tag);
                      }}
                      className="flex flex-col gap-2 sm:flex-row sm:items-end"
                    >
                      <div className="flex-1">
                        <Label htmlFor={`rename-${tag.id}`}>Tag name</Label>
                        <Input id={`rename-${tag.id}`} autoFocus value={editName} onChange={(e) => setEditName(e.target.value)} />
                      </div>
                      <Button type="submit">Save</Button>
                      <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                        Cancel
                      </Button>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">
                          {tag.name} <SampleBadge show={tag.is_sample} />
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {total === 0 ? "Not used yet" : `Used on ${total} ${total === 1 ? "record" : "records"}`}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Rename tag ${tag.name}`}
                        onClick={() => {
                          setEditing(tag.id);
                          setEditName(tag.name);
                        }}
                      >
                        <Pencil aria-hidden />
                      </Button>
                      <Button variant="ghost" size="icon" aria-label={`Delete tag ${tag.name}`} onClick={() => remove(tag)}>
                        <Trash2 aria-hidden className="text-brick" />
                      </Button>
                      {total > 0 && (
                        <div className="flex w-full flex-wrap gap-2">
                          {(Object.keys(LIST_FOR) as EntityType[])
                            .filter((k) => usage[k])
                            .map((k) => (
                              <Link
                                key={k}
                                href={LIST_FOR[k].href(tag.id)}
                                className="inline-flex min-h-11 items-center rounded-full border border-line px-3 text-sm hover:bg-muted"
                              >
                                {LIST_FOR[k].label}: {usage[k]}
                              </Link>
                            ))}
                        </div>
                      )}
                    </div>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
