"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, LogOut, MonitorSmartphone } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Card, ErrorBox, Loading } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AppTile } from "@/components/shell/app-switcher";
import { displayName, initials } from "@/components/shell/user-card";
import { PasswordForm, friendlyAuthError } from "@/features/auth/password-form";
import { APPS } from "@/lib/apps";
import { supabase } from "@/lib/supabase/client";
import { useData } from "@/lib/use-data";
import { formatDate } from "@/lib/format";

async function loadUser() {
  const { data, error } = await supabase().auth.getUser();
  if (error || !data.user) throw new Error("Please sign in again.");
  return data.user;
}

/** Your name and email, used by every app. */
export function ProfilePage() {
  const { data: user, loading, error } = useData(loadUser, []);
  if (loading) return <Loading />;
  if (error || !user) return <ErrorBox message={error ?? "Please sign in again."} />;
  return <ProfileForm email={user.email ?? ""} initialName={displayName(user)} joined={user.created_at} />;
}

function ProfileForm({ email, initialName, joined }: { email: string; initialName: string; joined: string }) {
  const [name, setName] = useState(initialName);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const full = name.trim();
    if (!full) return toast.error("Please type your name.");
    setBusy(true);
    const { error } = await supabase().auth.updateUser({ data: { full_name: full } });
    setBusy(false);
    if (error) return toast.error(friendlyAuthError(error.message));
    toast.success("Name saved. It shows in every app.");
  }

  return (
    <div className="max-w-2xl">
      <PageHeader title="Profile" description="Your details, shared by all your apps." />
      <Card>
        <div className="mb-5 flex items-center gap-4">
          <span className="grid size-16 place-items-center rounded-full bg-espresso text-xl font-bold text-on-espresso" aria-hidden>
            {initials(name || email)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-lg font-bold">{name || email.split("@")[0]}</p>
            <p className="truncate text-sm text-muted-foreground">Member since {formatDate(joined)}</p>
          </div>
        </div>
        <form onSubmit={save} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="full-name">Your name</Label>
            <Input id="full-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            <p className="text-sm text-muted-foreground">Shown on the launcher greeting and to people in your rooms.</p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" value={email} readOnly aria-describedby="email-hint" className="bg-muted" />
            <p id="email-hint" className="text-sm text-muted-foreground">Your Google account. It can&apos;t be changed here.</p>
          </div>
          <Button type="submit" disabled={busy || name.trim() === initialName} className="justify-self-start">
            {busy ? "Saving…" : "Save name"}
          </Button>
        </form>
      </Card>
    </div>
  );
}

/** Password and signing out, for all apps at once. */
export function SecurityPage() {
  const router = useRouter();
  const [busy, setBusy] = useState<"here" | "all" | null>(null);

  async function signOut(scope: "local" | "global") {
    setBusy(scope === "local" ? "here" : "all");
    const { error } = await supabase().auth.signOut({ scope });
    setBusy(null);
    if (error) return toast.error(friendlyAuthError(error.message));
    toast.success(scope === "global" ? "Signed out on all devices" : "Signed out");
    router.replace("/login");
  }

  return (
    <div className="max-w-2xl">
      <PageHeader title="Sign-in & security" description="How you sign in to all your apps." />
      <div className="grid gap-5">
        <Card title="Password">
          <p className="mb-4 text-sm text-muted-foreground">
            You always sign in with Google. A password adds a second way in: your Gmail address plus this password.
          </p>
          <PasswordForm submitLabel="Save password" onSaved={() => {}} />
        </Card>
        <Card title="Sign out">
          <div className="grid gap-3 sm:grid-cols-2">
            <Button variant="outline" disabled={busy !== null} onClick={() => signOut("local")}>
              <LogOut aria-hidden /> {busy === "here" ? "Signing out…" : "Sign out on this device"}
            </Button>
            <Button variant="destructive" disabled={busy !== null} onClick={() => signOut("global")}>
              <MonitorSmartphone aria-hidden /> {busy === "all" ? "Signing out…" : "Sign out on all devices"}
            </Button>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            “All devices” signs you out of every phone and computer within about an hour, including this one right away.
          </p>
        </Card>
      </div>
    </div>
  );
}

/** Every app in the suite, with a button to open it. */
export function AppsPage() {
  return (
    <div className="max-w-3xl">
      <PageHeader title="Apps" description="All the apps in your suite. New ones appear here, on the launcher and in the app switcher." />
      <ul className="grid gap-3">
        {APPS.map((app) => (
          <li key={app.id}>
            <Link
              href={app.href}
              className="flex min-h-11 items-center gap-4 rounded-lg border border-line bg-card p-4 hover:border-terracotta focus-visible:outline-2 focus-visible:outline-ring"
            >
              <AppTile id={app.id} />
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-bold">{app.name}</span>
                <span className="block text-sm text-muted-foreground">{app.description}</span>
              </span>
              <ArrowRight className="size-5 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
