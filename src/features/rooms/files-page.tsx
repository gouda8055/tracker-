"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Download, FileText, ImageIcon, Search, Timer, Video } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { ErrorBox, Loading } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { currentUser, supabase } from "@/lib/supabase/client";
import { useData, must } from "@/lib/use-data";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const FILE_DAYS = 7;
const DAY = 24 * 3600 * 1000;

type SharedFile = {
  id: string;
  room_id: string;
  email: string | null;
  file_path: string;
  file_name: string | null;
  file_size: number | null;
  file_type: string | null;
  created_at: string;
  rm_rooms: { name: string } | null;
};

type Filter = "all" | "images" | "videos" | "documents" | "soon";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "images", label: "Images" },
  { id: "videos", label: "Videos" },
  { id: "documents", label: "Documents" },
  { id: "soon", label: "Deleting soon" },
];

async function loadFiles() {
  const db = supabase();
  const [user, res] = await Promise.all([
    currentUser(),
    db
      .from("rm_messages")
      .select("id,room_id,email,file_path,file_name,file_size,file_type,created_at,rm_rooms(name)")
      .not("file_path", "is", null)
      .order("created_at", { ascending: false })
      .limit(300),
  ]);
  return { files: (must(res) ?? []) as unknown as SharedFile[], myEmail: user?.email ?? "" };
}

function size(b: number | null) {
  if (b == null) return "";
  if (b < 1024) return `${b} B`;
  if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1048576).toFixed(1)} MB`;
}

function deletesIn(createdAt: string) {
  const ms = new Date(createdAt).getTime() + FILE_DAYS * DAY - Date.now();
  if (ms <= 0) return { text: "any minute", soon: true };
  const h = ms / 3600000;
  if (h < 24) return { text: `in ${Math.max(1, Math.round(h))} h`, soon: true };
  const d = Math.round(h / 24);
  return { text: d === 1 ? "tomorrow" : `in ${d} days`, soon: d <= 2 };
}

function kindOf(type: string | null): Exclude<Filter, "all" | "soon"> {
  if (type?.startsWith("image/")) return "images";
  if (type?.startsWith("video/")) return "videos";
  return "documents";
}

/** Every file shared in your rooms, newest first. */
export function SharedFilesPage() {
  const { data, loading, error } = useData(loadFiles, [], "room-files");
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.files ?? []).filter((f) => {
      if (q && !(f.file_name ?? "").toLowerCase().includes(q) && !(f.rm_rooms?.name ?? "").toLowerCase().includes(q)) return false;
      if (filter === "all") return true;
      if (filter === "soon") return deletesIn(f.created_at).soon;
      return kindOf(f.file_type) === filter;
    });
  }, [data, filter, query]);

  async function download(f: SharedFile) {
    const { data: link, error: e } = await supabase()
      .storage.from("rm-files")
      .createSignedUrl(f.file_path, 300, { download: f.file_name ?? true });
    if (e || !link) return toast.error("Could not get this file. It may have just been deleted.");
    window.location.assign(link.signedUrl);
  }

  return (
    <div>
      <PageHeader
        title="Shared files"
        description={`Every file from your rooms. Files are deleted automatically ${FILE_DAYS} days after upload.`}
      />
      {loading && <Loading />}
      {error && <ErrorBox message={error} />}
      {data && data.files.length === 0 && (
        <EmptyState
          icon={FileText}
          title="No shared files yet"
          action={<Link href="/rooms" className="font-medium text-terracotta-ink underline">Go to my rooms</Link>}
        >
          Files you or others share in a room show up here, until they are deleted after {FILE_DAYS} days.
        </EmptyState>
      )}
      {data && data.files.length > 0 && (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filter === f.id}
                  onClick={() => setFilter(f.id)}
                  className={cn(
                    "min-h-11 rounded-full border px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring",
                    filter === f.id ? "border-primary bg-primary text-primary-foreground" : "border-line bg-card hover:bg-muted",
                  )}
                >
                  {f.label}
                  {f.id === "all" ? ` (${data.files.length})` : ""}
                </button>
              ))}
            </div>
            <label className="relative ml-auto w-full sm:w-64">
              <span className="sr-only">Search files</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search files…" className="pl-9" />
            </label>
          </div>

          {shown.length === 0 ? (
            <p className="rounded-lg border border-dashed border-line bg-card p-6 text-center text-muted-foreground">No files match.</p>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-card">
              {shown.map((f) => {
                const k = kindOf(f.file_type);
                const Icon = k === "images" ? ImageIcon : k === "videos" ? Video : FileText;
                const due = deletesIn(f.created_at);
                const by = f.email && f.email === data.myEmail ? "You" : (f.email ?? "someone").split("@")[0];
                return (
                  <li key={f.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-md bg-muted text-terracotta-ink">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1 basis-56">
                      <p className="truncate font-semibold" title={f.file_name ?? ""}>{f.file_name}</p>
                      <p className="text-sm text-muted-foreground">
                        <Link href={`/rooms?room=${f.room_id}`} className="underline-offset-2 hover:underline">{f.rm_rooms?.name ?? "Room"}</Link>
                        {" · "}{by} · {size(f.file_size)} · {formatDate(f.created_at)}
                      </p>
                    </div>
                    <span className={cn("inline-flex items-center gap-1.5 text-sm font-semibold", due.soon ? "text-amber-ink" : "text-muted-foreground")}>
                      <Timer className="size-4" aria-hidden /> Deletes {due.text}
                    </span>
                    <Button variant="outline" onClick={() => download(f)}>
                      <Download aria-hidden /> Download
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
