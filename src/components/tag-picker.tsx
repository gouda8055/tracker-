"use client";

import { useState } from "react";
import { Plus, Tag as TagIcon, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { getOrCreateTag } from "@/lib/lookups";

type TagOption = { id: string; name: string };

/**
 * Choose tags for a record. Type a new name and press "Add" to create a tag.
 * value = list of chosen tag ids.
 */
export function TagPicker({
  allTags,
  value,
  onChange,
  onTagCreated,
  id,
}: {
  allTags: TagOption[];
  value: string[];
  onChange: (ids: string[]) => void;
  onTagCreated?: (tag: TagOption) => void;
  id?: string;
}) {
  const [text, setText] = useState("");
  const [extra, setExtra] = useState<TagOption[]>([]);
  const known = [...allTags, ...extra.filter((e) => !allTags.some((t) => t.id === e.id))];
  const chosen = known.filter((t) => value.includes(t.id));
  const suggestions = known
    .filter((t) => !value.includes(t.id))
    .filter((t) => !text.trim() || t.name.toLowerCase().includes(text.trim().toLowerCase()))
    .slice(0, 8);

  async function add() {
    const tag = await getOrCreateTag(text);
    if (!tag) return;
    if (!known.some((t) => t.id === tag.id)) {
      setExtra((list) => [...list, tag]);
      onTagCreated?.(tag);
    }
    if (!value.includes(tag.id)) onChange([...value, tag.id]);
    setText("");
  }

  return (
    <div className="grid gap-2">
      {chosen.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Chosen tags">
          {chosen.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => onChange(value.filter((v) => v !== t.id))}
                className="inline-flex min-h-9 items-center gap-1 rounded-full border border-terracotta/40 bg-terracotta/10 px-3 text-sm text-terracotta-ink hover:bg-terracotta/20"
                aria-label={`Remove tag ${t.name}`}
              >
                <TagIcon className="size-3.5" aria-hidden />
                {t.name}
                <X className="size-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <Input
          id={id}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void add();
            }
          }}
          placeholder="Type a tag name"
        />
        <Button type="button" variant="outline" onClick={add} disabled={!text.trim()}>
          <Plus aria-hidden /> Add
        </Button>
      </div>
      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChange([...value, t.id])}
              className="inline-flex min-h-9 items-center gap-1 rounded-full border border-line bg-card px-3 text-sm hover:bg-muted"
            >
              <Plus className="size-3.5" aria-hidden />
              {t.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Read-only tag chips. */
export function TagChips({ ids, allTags }: { ids: string[] | undefined; allTags: TagOption[] }) {
  if (!ids?.length) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {ids.map((id) => {
        const tag = allTags.find((t) => t.id === id);
        if (!tag) return null;
        return (
          <span
            key={id}
            className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground"
          >
            <TagIcon className="size-3" aria-hidden />
            {tag.name}
          </span>
        );
      })}
    </span>
  );
}
