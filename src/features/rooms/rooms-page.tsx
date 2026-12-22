"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Copy,
  Download,
  FileText,
  ImageIcon,
  LogIn,
  LockKeyhole,
  MessagesSquare,
  Paperclip,
  Plus,
  Send,
  Timer,
  Trash2,
  Users,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { ErrorBox, Loading, Pill } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { currentUser, supabase } from "@/lib/supabase/client";
import { SUPABASE_URL } from "@/lib/supabase/env";
import { useData, must } from "@/lib/use-data";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { loadRoomsSettings, ROOMS_INVITES_CHANGED } from "./settings";

/* ---------------- types + small helpers ---------------- */

type Room = {
  id: string;
  code: string;
  name: string;
  owner_id: string;
  has_password: boolean;
  expires_at: string | null;
  created_at: string;
};

type Member = { user_id: string; email: string | null; role: "owner" | "member"; joined_at: string };

type Message = {
  id: string;
  room_id: string;
  user_id: string;
  email: string | null;
  body: string | null;
  file_path: string | null;
  file_name: string | null;
  file_size: number | null;
  file_type: string | null;
  file_deleted_at: string | null;
  created_at: string;
  /** On screen already, still on its way to the database */
  sending?: boolean;
};

const BUCKET = "rm-files";
const MAX_FILE = 50 * 1024 * 1024;
/** Shared files are deleted this many days after upload (the message stays). */
const FILE_DAYS = 7;

function fileGoneDate(createdAt: string) {
  return formatDate(new Date(new Date(createdAt).getTime() + FILE_DAYS * 24 * 3600 * 1000));
}

const EXPIRY_OPTIONS = [
  { label: "1 hour", hours: 1 },
  { label: "24 hours", hours: 24 },
  { label: "7 days", hours: 24 * 7 },
  { label: "30 days", hours: 24 * 30 },
  { label: "Never", hours: 0 },
];

const ROOM_ERRORS: Record<string, string> = {
  room_not_found: "No room with that code, or it has expired.",
  password_required: "This room needs a password.",
  wrong_password: "That password is not right.",
  not_owner: "Only the person who made the room can do that.",
  bad_email: "That doesn't look like an email address.",
  self_invite: "That's your own email.",
  already_member: "That person is already in this room.",
  not_member: "You are not a member of this room any more.",
  invite_not_found: "This invite is no longer open.",
};

export function roomError(error: { message?: string } | null): string {
  const m = error?.message ?? "";
  const key = Object.keys(ROOM_ERRORS).find((k) => m.includes(k));
  if (key) return ROOM_ERRORS[key];
  if (m.toLowerCase().includes("fetch")) return "Can't reach the database. Check your internet.";
  return m || "Something went wrong.";
}

function fileSize(b: number | null) {
  if (b == null) return "";
  if (b < 1024) return `${b} B`;
  if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1048576).toFixed(1)} MB`;
}

function timeLabel(iso: string) {
  const d = new Date(iso);
  const time = d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });
  const sameDay = formatDate(d) === formatDate(new Date());
  return sameDay ? time : `${formatDate(d)}, ${time}`;
}

function expiryLabel(iso: string | null) {
  if (!iso) return "Never expires";
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "Expired";
  const h = ms / 3600000;
  if (h < 1) return `Deletes in ${Math.max(1, Math.round(ms / 60000))} min`;
  if (h < 48) return `Deletes in ${Math.round(h)} h`;
  return `Deletes in ${Math.round(h / 24)} days`;
}

const shortName = (email: string | null) => (email ? email.split("@")[0] : "someone");

async function copyText(value: string, what = "Copied") {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(what);
  } catch {
    toast.error("Could not copy. Select the text and copy it by hand.");
  }
}

/* ---------------- page ---------------- */

/** /rooms shows your rooms; /rooms?room=<id> opens one; /rooms?join=<code> opens the join box. */
export function RoomsPage() {
  const params = useSearchParams();
  const roomId = params.get("room");
  const joinCode = params.get("join");
  return roomId ? <RoomView roomId={roomId} /> : <RoomList joinCode={joinCode} />;
}

async function loadRooms() {
  const [user, rooms, settings] = await Promise.all([
    currentUser(),
    supabase()
      .from("rm_rooms")
      .select("id,code,name,owner_id,has_password,expires_at,created_at")
      .order("created_at", { ascending: false }),
    loadRoomsSettings().catch(() => null),
  ]);
  return { rooms: must(rooms) as Room[], userId: user?.id ?? "", defaultHours: settings?.default_expiry_hours ?? 24 * 7 };
}

function RoomList({ joinCode }: { joinCode: string | null }) {
  const router = useRouter();
  const { data, loading, error } = useData(loadRooms, [], "rooms");
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(Boolean(joinCode));

  const open = (id: string) => router.push(`/rooms?room=${id}`);

  return (
    <div>
      <PageHeader
        title="My rooms"
        description="Share texts and files with your team, or between your own phone and laptop."
        actions={
          <>
            <Button variant="outline" onClick={() => setJoinOpen(true)}>
              <LogIn aria-hidden /> Join
            </Button>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus aria-hidden /> New room
            </Button>
          </>
        }
      />

      {loading && <Loading />}
      {error && <ErrorBox message={error} />}

      {data && data.rooms.length === 0 && (
        <EmptyState
          icon={MessagesSquare}
          title="No rooms yet"
          action={<Button onClick={() => setCreateOpen(true)}><Plus aria-hidden /> Make your first room</Button>}
        >
          Make a room, then send its 6-letter code to your team. Tip: a room just for yourself is
          the easiest way to move text and files between your phone and laptop.
        </EmptyState>
      )}

      {data && data.rooms.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {data.rooms.map((r) => (
            <li key={r.id}>
              <Link
                href={`/rooms?room=${r.id}`}
                className="flex min-h-11 flex-col gap-2 rounded-lg border border-line bg-card p-4 hover:border-terracotta focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="flex items-center gap-2 text-lg font-semibold text-ink">
                  {r.has_password && <LockKeyhole className="size-4 text-muted-foreground" aria-label="Has a password" />}
                  <span className="truncate">{r.name}</span>
                </span>
                <span className="flex flex-wrap gap-2">
                  <Pill tone="neutral">Code {r.code}</Pill>
                  <Pill tone={r.expires_at ? "warn" : "neutral"} icon={Timer}>{expiryLabel(r.expires_at)}</Pill>
                  {r.owner_id === data.userId && <Pill tone="accent" icon={Users}>Yours</Pill>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <CreateRoomDialog
        key={data?.defaultHours ?? "default"}
        defaultHours={data?.defaultHours ?? 24 * 7}
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={open}
      />
      <JoinRoomDialog
        open={joinOpen}
        onOpenChange={(v) => {
          setJoinOpen(v);
          if (!v && joinCode) router.replace("/rooms");
        }}
        key={joinCode ?? ""}
        initialCode={joinCode ?? ""}
        onJoined={open}
      />
    </div>
  );
}

/* ---------------- create / join ---------------- */

function CreateRoomDialog({
  open,
  onOpenChange,
  onCreated,
  defaultHours,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCreated: (id: string) => void;
  defaultHours: number;
}) {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [hours, setHours] = useState(
    EXPIRY_OPTIONS.some((o) => o.hours === defaultHours) ? defaultHours : 24 * 7,
  );
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await supabase().rpc("rm_create_room", {
      p_name: name,
      p_password: password || null,
      p_expires_hours: hours || null,
    });
    setBusy(false);
    if (error) return toast.error(roomError(error));
    toast.success(`Room “${name.trim()}” is ready`);
    setName("");
    setPassword("");
    onOpenChange(false);
    onCreated(data as string);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl">New room</DialogTitle>
          <DialogDescription>Anyone with the code (and password, if you set one) can join.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="room-name">Room name</Label>
            <Input id="room-name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Design team, My devices" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="room-password">Password (optional)</Label>
            <Input id="room-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Leave empty for no password" autoComplete="off" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="room-expiry">Delete the room automatically after</Label>
            <select
              id="room-expiry"
              value={hours}
              onChange={(e) => setHours(Number(e.target.value))}
              className="h-11 rounded-lg border border-input bg-card px-3 text-base focus-visible:outline-2 focus-visible:outline-ring"
            >
              {EXPIRY_OPTIONS.map((o) => (
                <option key={o.label} value={o.hours}>{o.label}</option>
              ))}
            </select>
            <p className="text-sm text-muted-foreground">
              When it expires, all its messages and files are deleted for good. Shared files are
              always deleted {FILE_DAYS} days after they are uploaded, even if the room never expires.
            </p>
          </div>
          <Button type="submit" disabled={busy || !name.trim()}>{busy ? "Making room…" : "Make room"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function JoinRoomDialog({
  open,
  onOpenChange,
  initialCode,
  onJoined,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initialCode: string;
  onJoined: (id: string) => void;
}) {
  const [code, setCode] = useState(initialCode.toUpperCase());
  const [password, setPassword] = useState("");
  const [needPassword, setNeedPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setProblem(null);
    const { data, error } = await supabase().rpc("rm_join_room", { p_code: code, p_password: password || null });
    setBusy(false);
    if (error) {
      if (/password_required|wrong_password/.test(error.message)) setNeedPassword(true);
      return setProblem(roomError(error));
    }
    toast.success("You joined the room");
    setPassword("");
    setNeedPassword(false);
    onOpenChange(false);
    onJoined(data as string);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl">Join a room</DialogTitle>
          <DialogDescription>Type the 6-character code you were sent.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="join-code">Room code</Label>
            <Input
              id="join-code"
              required
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="font-mono tracking-widest uppercase"
              autoComplete="off"
            />
          </div>
          {needPassword && (
            <div className="grid gap-2">
              <Label htmlFor="join-password">Room password</Label>
              <Input id="join-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
            </div>
          )}
          {problem && <p role="alert" className="text-sm text-brick">{problem}</p>}
          <Button type="submit" disabled={busy || code.trim().length < 6}>{busy ? "Joining…" : "Join room"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- one room ---------------- */

async function loadRoom(roomId: string) {
  const db = supabase();
  const [user, room, members, messages, settings] = await Promise.all([
    currentUser(),
    db.from("rm_rooms").select("id,code,name,owner_id,has_password,expires_at,created_at").eq("id", roomId).maybeSingle(),
    db.from("rm_members").select("user_id,email,role,joined_at").eq("room_id", roomId).order("joined_at"),
    db.from("rm_messages").select("*").eq("room_id", roomId).order("created_at", { ascending: false }).limit(500),
    loadRoomsSettings().catch(() => null),
  ]);
  const list = ((must(messages) ?? []) as Message[]).reverse(); // the newest 500, oldest first
  return {
    notify: settings?.notify_messages ?? false,
    user: user ? { id: user.id, email: user.email ?? null } : null,
    room: must(room) as Room | null,
    members: (must(members) ?? []) as Member[],
    messages: list,
    urls: await signedUrls(list),
  };
}

/** Private files get a link that works for 1 hour. */
async function signedUrls(list: Message[]): Promise<Record<string, string>> {
  const paths = list.map((m) => m.file_path).filter((p): p is string => Boolean(p));
  if (!paths.length) return {};
  const { data } = await supabase().storage.from(BUCKET).createSignedUrls(paths, 3600);
  const out: Record<string, string> = {};
  for (const d of data ?? []) if (d.signedUrl && d.path) out[d.path] = d.signedUrl;
  return out;
}

function RoomView({ roomId }: { roomId: string }) {
  const { data, loading, error, reload } = useData(() => loadRoom(roomId), [roomId]);

  // Phones cut the live connection in the background: catch up when you come back
  useEffect(() => {
    const onShow = () => document.visibilityState === "visible" && reload();
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [reload]);

  if (loading) return <Loading />;
  if (error && !data) return <ErrorBox message={error} />;
  if (!data?.room || !data.user) {
    return (
      <EmptyState
        icon={MessagesSquare}
        title="Room not found"
        action={<Link href="/rooms" className="font-medium text-terracotta-ink underline">Back to rooms</Link>}
      >
        It may have expired, been deleted, or you are not a member.
      </EmptyState>
    );
  }
  return (
    <Chat
      key={data.room.id}
      room={data.room}
      user={data.user}
      initialMembers={data.members}
      initialMessages={data.messages}
      initialUrls={data.urls}
      notify={data.notify}
    />
  );
}

function Chat({
  room,
  user,
  initialMembers,
  initialMessages,
  initialUrls,
  notify,
}: {
  room: Room;
  user: { id: string; email: string | null };
  initialMembers: Member[];
  initialMessages: Message[];
  initialUrls: Record<string, string>;
  notify: boolean;
}) {
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [members] = useState<Member[]>(initialMembers);
  const [urls, setUrls] = useState<Record<string, string>>(initialUrls);
  const [text, setText] = useState("");
  const [uploading, setUploading] = useState<{ tag: string; name: string }[]>([]);
  const [dragging, setDragging] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const hidden = useRef(new Set<string>()); // messages waiting for Undo before being deleted
  const isOwner = room.owner_id === user.id;
  const inviteLink = typeof window === "undefined" ? "" : `${window.location.origin}/rooms?join=${room.code}`;

  // Adds a message, or replaces the "Sending…" copy of it with the saved one
  const addMessage = useCallback((m: Message) => {
    setMessages((list) => (list.some((x) => x.id === m.id) ? list.map((x) => (x.id === m.id ? m : x)) : [...list, m]));
  }, []);

  // The room was loaded again (e.g. back from another app): show what was missed
  const [loaded, setLoaded] = useState(initialMessages);
  if (loaded !== initialMessages) {
    setLoaded(initialMessages);
    const known = new Set(initialMessages.map((m) => m.id));
    const newest = initialMessages.at(-1)?.created_at ?? "9999";
    const wasThere = new Set(loaded.map((m) => m.id));
    setMessages((list) => {
      const shown = new Set(list.map((m) => m.id));
      return [
        // a message you just deleted (still in Undo) was there before but isn't shown: keep it hidden
        ...initialMessages.filter((m) => shown.has(m.id) || !wasThere.has(m.id)),
        ...list.filter((m) => !known.has(m.id) && (m.sending || m.created_at > newest)),
      ];
    });
    setUrls((u) => ({ ...u, ...initialUrls }));
  }

  const signFiles = useCallback(async (list: Message[]) => {
    const fresh = await signedUrls(list);
    setUrls((u) => ({ ...u, ...fresh }));
  }, []);

  // Live updates while the room is open
  useEffect(() => {
    const db = supabase();
    const channel = db
      .channel(`rm-room-${room.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "rm_messages", filter: `room_id=eq.${room.id}` },
        (p) => {
          const m = p.new as Message;
          addMessage(m);
          signFiles([m]);
          // Optional desktop notification (Rooms settings) when the tab is in the background
          if (
            notify &&
            m.user_id !== user.id &&
            typeof Notification !== "undefined" &&
            Notification.permission === "granted" &&
            document.hidden
          ) {
            new Notification(`New in ${room.name}`, {
              body: m.body ? m.body.slice(0, 120) : `${shortName(m.email)} shared ${m.file_name ?? "a file"}`,
            });
          }
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "rm_messages", filter: `room_id=eq.${room.id}` },
        (p) => {
          const m = p.new as Message;
          setMessages((list) => list.map((x) => (x.id === m.id ? m : x)));
        },
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "rm_messages", filter: `room_id=eq.${room.id}` },
        (p) => setMessages((list) => list.filter((x) => x.id !== (p.old as { id: string }).id)),
      )
      .subscribe();
    return () => {
      db.removeChannel(channel);
    };
  }, [room.id, room.name, user.id, notify, signFiles, addMessage]);

  // Keep the newest message in view
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, uploading.length]);

  async function sendText() {
    const body = text.trim();
    if (!body) return;
    setText("");
    // Show it straight away; the saved copy (same id) replaces it a moment later
    const id = crypto.randomUUID();
    const row = { id, room_id: room.id, user_id: user.id, email: user.email, body };
    addMessage({
      ...row,
      file_path: null,
      file_name: null,
      file_size: null,
      file_type: null,
      file_deleted_at: null,
      created_at: new Date().toISOString(),
      sending: true,
    });
    const { data, error } = await supabase().from("rm_messages").insert(row).select().single();
    if (error) {
      setMessages((list) => list.filter((x) => x.id !== id));
      setText((now) => now || body);
      return toast.error(roomError(error));
    }
    addMessage(data as Message);
  }

  async function uploadFiles(fileList: FileList | File[] | null) {
    const files = Array.from(fileList ?? []);
    for (const file of files) {
      if (file.size > MAX_FILE) {
        toast.error(`${file.name} is bigger than 50 MB.`);
        continue;
      }
      const tag = crypto.randomUUID();
      setUploading((u) => [...u, { tag, name: file.name }]);
      const safeName = file.name.replace(/[^\w.\-]+/g, "_").slice(-120);
      const path = `${room.id}/${tag}-${safeName}`;
      const up = await supabase().storage.from(BUCKET).upload(path, file, {
        contentType: file.type || "application/octet-stream",
      });
      if (up.error) {
        setUploading((u) => u.filter((x) => x.tag !== tag));
        toast.error(`Could not upload ${file.name}: ${roomError(up.error)}`);
        continue;
      }
      const caption = text.trim();
      if (caption) setText("");
      const { data, error } = await supabase()
        .from("rm_messages")
        .insert({
          room_id: room.id,
          user_id: user.id,
          email: user.email,
          body: caption || null,
          file_path: path,
          file_name: file.name,
          file_size: file.size,
          file_type: file.type || null,
        })
        .select()
        .single();
      setUploading((u) => u.filter((x) => x.tag !== tag));
      if (error) {
        await supabase().storage.from(BUCKET).remove([path]);
        toast.error(roomError(error));
        continue;
      }
      addMessage(data as Message);
      signFiles([data as Message]);
    }
  }

  // Delete with Undo: hide the message now, really delete it after 6 seconds
  const deleteMessage = useCallback((m: Message) => {
    hidden.current.add(m.id);
    setMessages((list) => list.filter((x) => x.id !== m.id));
    const timer = setTimeout(async () => {
      if (!hidden.current.has(m.id)) return;
      hidden.current.delete(m.id);
      if (m.file_path) await supabase().storage.from(BUCKET).remove([m.file_path]);
      const { error } = await supabase().from("rm_messages").delete().eq("id", m.id);
      if (error) toast.error(roomError(error));
    }, 6000);
    toast("Message deleted", {
      duration: 6000,
      action: {
        label: "Undo",
        onClick: () => {
          clearTimeout(timer);
          hidden.current.delete(m.id);
          setMessages((list) =>
            [...list, m].sort((a, b) => a.created_at.localeCompare(b.created_at)),
          );
        },
      },
    });
  }, []);

  async function leaveOrDelete() {
    setConfirmOpen(false);
    if (isOwner) {
      const { error } = await supabase().rpc("rm_close_room", { p_room: room.id });
      if (error) return toast.error(roomError(error));
      // Ask the cleanup to run now (it also runs every 10 minutes)
      fetch(`${SUPABASE_URL}/functions/v1/rm-cleanup`, { method: "POST" }).catch(() => {});
      toast.success("Room deleted");
    } else {
      const { error } = await supabase().from("rm_members").delete().eq("room_id", room.id).eq("user_id", user.id);
      if (error) return toast.error(roomError(error));
      toast.success("You left the room");
    }
    router.push("/rooms");
  }

  return (
    <div
      className="relative flex h-[calc(100dvh-13rem)] min-h-[420px] flex-col md:h-[calc(100dvh-6rem)]"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        uploadFiles(e.dataTransfer.files);
      }}
    >
      <header className="flex items-center gap-2 pb-3">
        <Link
          href="/rooms"
          aria-label="Back to rooms"
          className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
        >
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-2 truncate text-2xl font-semibold text-ink md:text-3xl">
            {room.has_password && <LockKeyhole className="size-5 shrink-0 text-muted-foreground" aria-label="Has a password" />}
            <span className="truncate">{room.name}</span>
          </h1>
          <p className="truncate text-sm text-muted-foreground">
            Code <span className="font-mono tracking-wider">{room.code}</span> · {members.length}{" "}
            {members.length === 1 ? "member" : "members"} · {expiryLabel(room.expires_at)}
          </p>
        </div>
        <Button variant="outline" onClick={() => setInfoOpen(true)}>
          <Users aria-hidden /> <span className="hidden sm:inline">Invite</span>
        </Button>
      </header>

      <div
        ref={listRef}
        className={cn(
          "flex flex-1 flex-col gap-3 overflow-y-auto rounded-lg border border-line bg-card p-3 md:p-4",
          dragging && "border-2 border-dashed border-terracotta",
        )}
      >
        {messages.length === 0 && uploading.length === 0 && (
          <p className="m-auto max-w-xs text-center text-muted-foreground">
            No messages yet. Type something below, paste an image, or drop a file here.
            Files are kept for {FILE_DAYS} days, then deleted automatically.
          </p>
        )}
        {messages.map((m) => (
          <Bubble
            key={m.id}
            m={m}
            mine={m.user_id === user.id}
            url={m.file_path ? urls[m.file_path] : undefined}
            onDelete={deleteMessage}
          />
        ))}
        {uploading.map((u) => (
          <p key={u.tag} role="status" className="self-end rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
            Uploading {u.name}…
          </p>
        ))}
      </div>

      <form
        className="mt-3 flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          sendText();
        }}
      >
        <Button type="button" variant="outline" size="icon" aria-label="Attach files" onClick={() => fileRef.current?.click()}>
          <Paperclip aria-hidden />
        </Button>
        <input
          ref={fileRef}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            uploadFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <label htmlFor="room-message" className="sr-only">Message</label>
        <Textarea
          id="room-message"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={(e) => {
            const files = Array.from(e.clipboardData?.files ?? []);
            if (files.length) {
              e.preventDefault();
              uploadFiles(files);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              sendText();
            }
          }}
          className="max-h-40 min-h-11 flex-1 resize-none"
          rows={1}
        />
        <Button type="submit" disabled={!text.trim()} aria-label="Send">
          <Send aria-hidden /> <span className="hidden sm:inline">Send</span>
        </Button>
      </form>

      {dragging && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center rounded-lg bg-paper/70 text-xl font-semibold text-terracotta-ink">
          Drop files to share
        </div>
      )}

      {/* Invite + members */}
      <Dialog open={infoOpen} onOpenChange={setInfoOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl">Invite people</DialogTitle>
            <DialogDescription>
              Invite someone by email, or send the link. They sign in with Google, open Rooms and
              accept the invite, or press Join and type code{" "}
              <b className="font-mono">{room.code}</b>
              {room.has_password ? " plus the room password." : "."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="invite-link">Invite link</Label>
            <div className="flex gap-2">
              <Input id="invite-link" readOnly value={inviteLink} onFocus={(e) => e.target.select()} className="font-mono text-sm" />
              <Button variant="outline" onClick={() => copyText(inviteLink, "Invite link copied")}>
                <Copy aria-hidden /> Copy
              </Button>
            </div>
          </div>
          <InviteByEmail roomId={room.id} />
          <div className="grid gap-2">
            <p className="text-sm font-medium">Members</p>
            <ul className="grid gap-1">
              {members.map((m) => (
                <li key={m.user_id} className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="break-all">{m.email ?? "Unknown"}</span>
                  {m.role === "owner" && <Pill tone="accent">Owner</Pill>}
                  {m.user_id === user.id && <Pill tone="neutral">You</Pill>}
                </li>
              ))}
            </ul>
          </div>
          <Button variant="destructive" onClick={() => { setInfoOpen(false); setConfirmOpen(true); }}>
            <Trash2 aria-hidden /> {isOwner ? "Delete room" : "Leave room"}
          </Button>
        </DialogContent>
      </Dialog>

      {/* Confirm leave / delete */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl">{isOwner ? "Delete this room?" : "Leave this room?"}</DialogTitle>
            <DialogDescription>
              {isOwner
                ? "All messages and files are removed for everyone. This can't be undone."
                : "You can join again later with the code."}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={leaveOrDelete}>
              <Trash2 aria-hidden /> {isOwner ? "Delete for everyone" : "Leave"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** One message. memo: typing in the box doesn't redraw every message. */
const Bubble = memo(function Bubble({ m, mine, url, onDelete }: { m: Message; mine: boolean; url?: string; onDelete: (m: Message) => void }) {
  const isImage = m.file_type?.startsWith("image/");
  const isVideo = m.file_type?.startsWith("video/");
  const FileIcon = isImage ? ImageIcon : isVideo ? Video : FileText;
  const fileRemoved = !m.file_path && Boolean(m.file_name);
  return (
    <div className={cn("flex max-w-[88%] flex-col gap-1 md:max-w-[75%]", mine ? "items-end self-end" : "items-start self-start")}>
      <p className="px-1 text-xs text-muted-foreground">
        {mine ? "You" : shortName(m.email)} · {m.sending ? "Sending…" : timeLabel(m.created_at)}
      </p>
      <div className={cn("max-w-full rounded-lg border px-3 py-2", mine ? "border-terracotta/30 bg-terracotta/10" : "border-line bg-paper")}>
        {m.file_path && (
          <div className="grid gap-2">
            {isImage && url && (
              <a href={url} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element -- private, short-lived file link */}
                <img src={url} alt={m.file_name ?? "Shared image"} decoding="async" className="max-h-72 max-w-full rounded-md" />
              </a>
            )}
            {isVideo && url && <video src={url} controls className="max-h-72 max-w-full rounded-md" />}
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <FileIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0 flex-1 truncate" title={m.file_name ?? ""}>{m.file_name}</span>
              <span className="shrink-0 text-muted-foreground">{fileSize(m.file_size)}</span>
            </div>
            <p className="text-xs text-muted-foreground">Deleted on {fileGoneDate(m.created_at)}</p>
            {url && (
              <a
                href={`${url}&download=${encodeURIComponent(m.file_name ?? "file")}`}
                className="inline-flex min-h-11 items-center gap-2 self-start rounded-lg border border-line bg-card px-3 text-sm font-medium hover:bg-muted"
              >
                <Download className="size-4" aria-hidden /> Download
              </a>
            )}
          </div>
        )}
        {fileRemoved && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Timer className="size-4 shrink-0" aria-hidden />
            <span className="min-w-0">
              <span className="line-through">{m.file_name}</span> — file removed after {FILE_DAYS} days
            </span>
          </p>
        )}
        {m.body && <p className={cn("text-base break-words whitespace-pre-wrap", (m.file_path || fileRemoved) && "mt-2")}>{m.body}</p>}
      </div>
      <div className="flex gap-1">
        {m.body && (
          <Button variant="ghost" size="sm" className="h-11 px-2 text-muted-foreground" onClick={() => copyText(m.body ?? "")}>
            <Copy aria-hidden /> Copy
          </Button>
        )}
        {mine && !m.sending && (
          <Button variant="ghost" size="sm" className="h-11 px-2 text-brick" onClick={() => onDelete(m)}>
            <Trash2 aria-hidden /> Delete
          </Button>
        )}
      </div>
    </div>
  );
});

/** Invite someone by their Google email; they accept it on their Invites page. */
function InviteByEmail({ roomId }: { roomId: string }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase().rpc("rm_invite", { p_room: roomId, p_email: email });
    setBusy(false);
    if (error) return toast.error(roomError(error));
    toast.success(`Invite sent to ${email.trim().toLowerCase()}. They'll see it under Invites.`);
    setEmail("");
    window.dispatchEvent(new Event(ROOMS_INVITES_CHANGED));
  }

  return (
    <form onSubmit={send} className="grid gap-2">
      <Label htmlFor="invite-email">Invite by email</Label>
      <div className="flex gap-2">
        <Input
          id="invite-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name@gmail.com"
          autoComplete="off"
        />
        <Button type="submit" disabled={busy || !email.trim()}>
          {busy ? "Sending…" : "Invite"}
        </Button>
      </div>
    </form>
  );
}
