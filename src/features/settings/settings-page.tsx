"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DatabaseBackup, Download, FlaskConical, LogOut, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Card, ErrorBox, Loading } from "@/components/bits";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase/client";
import { useData } from "@/lib/use-data";
import { loadSettings } from "@/lib/settings";
import { loadLookups } from "@/lib/lookups";
import { fetchAll, friendlyError } from "@/lib/db";
import { downloadCsv } from "@/lib/download";
import { formatDate, todayISO } from "@/lib/format";
import type { ContactRow } from "@/lib/types";
import { cn } from "@/lib/utils";
import { addSampleData, deleteEverything, downloadBackup, readBackup, removeSampleData, restoreBackup, type Backup } from "./data-tools";
import { ImportExpenses } from "./import-expenses";
import { PasswordForm } from "@/features/auth/password-form";

async function loadAll() {
  const [settings, lookups, user, sample] = await Promise.all([
    loadSettings(),
    loadLookups(),
    supabase().auth.getUser(),
    supabase().from("projects").select("id", { count: "exact", head: true }).eq("is_sample", true),
  ]);
  return { settings, lookups, email: user.data.user?.email ?? "", hasSample: (sample.count ?? 0) > 0 };
}

function Section({ id, title, children, className }: { id: string; title: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn("scroll-mt-20", className)}>
      <Card>
        <h2 id={`${id}-title`} className="mb-3 text-xl font-semibold">
          {title}
        </h2>
        {children}
      </Card>
    </section>
  );
}

export function SettingsPage() {
  const router = useRouter();
  const { data, loading, error, reload } = useData(loadAll, []);
  const [busy, setBusy] = useState<string | null>(null);

  // Jump to #backup / #sample / #import once the page has loaded
  useEffect(() => {
    if (data && window.location.hash) document.querySelector(window.location.hash)?.scrollIntoView();
  }, [data]);

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(label);
    try {
      await fn();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(null);
    }
  }

  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox message={error ?? "Could not load settings."} />;

  const backupNow = () =>
    run("backup", async () => {
      const n = await downloadBackup();
      toast.success(`Backup downloaded (${n} records). Keep it somewhere safe, e.g. Google Drive.`);
      reload();
    });

  return (
    <>
      <PageHeader title="Settings" description="Your preferences, backups and data tools." />
      <div className="flex flex-col gap-6">
        <Preferences settings={data.settings} onSaved={reload} />

        <Section id="backup" title="Backup & restore">
          <p className="mb-3 text-sm text-muted-foreground">
            A backup is one file with all your records (text only). Last backup:{" "}
            <strong className="text-ink">{data.settings.last_backup_at ? formatDate(data.settings.last_backup_at.slice(0, 10)) : "never"}</strong>.
          </p>
          <Button onClick={backupNow} disabled={!!busy}>
            <DatabaseBackup aria-hidden /> {busy === "backup" ? "Preparing…" : "Download backup"}
          </Button>
          <Restore disabled={!!busy} onDone={reload} />
        </Section>

        <Section id="import" title="Import past expenses">
          <p className="mb-3 text-sm text-muted-foreground">
            From a spreadsheet (CSV or .xlsx). Download the template, or use your own file and match the columns.
          </p>
          <ImportExpenses lookups={data.lookups} onDone={reload} />
        </Section>

        <Section id="export" title="Export">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={!!busy}
              onClick={() =>
                run("contacts", async () => {
                  const contacts = await fetchAll<ContactRow>("contacts");
                  const event = (id: string | null) => data.lookups.events.find((e) => e.id === id)?.name ?? "";
                  downloadCsv(
                    contacts.map((c) => ({
                      Name: c.full_name,
                      Company: c.company ?? "",
                      Role: c.role ?? "",
                      Phones: c.phones.join(", "),
                      Email: c.email ?? "",
                      Website: c.website ?? "",
                      Address: c.address ?? "",
                      GSTIN: c.gstin ?? "",
                      "Met at": event(c.met_at_event_id),
                      "Follow-up": c.follow_up_status,
                      "Next follow-up": c.next_follow_up_date ? formatDate(c.next_follow_up_date) : "",
                      "Next step": c.next_step ?? "",
                      Notes: c.notes ?? "",
                    })),
                    `Contacts_${todayISO()}.csv`,
                  );
                })
              }
            >
              <Download aria-hidden /> Contacts (CSV)
            </Button>
            <Link href="/money" className={buttonVariants({ variant: "outline" })}>
              Expenses & income (CSV / Excel) →
            </Link>
          </div>
        </Section>

        <Section id="sample" title="Sample data">
          <p className="mb-3 text-sm text-muted-foreground">
            Made-up projects, expenses, events and contacts to try the app. Every sample record is labelled “Sample”.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={!!busy}
              onClick={() =>
                run("sample-add", async () => {
                  await addSampleData();
                  toast.success("Sample data added");
                  reload();
                })
              }
            >
              <FlaskConical aria-hidden /> {busy === "sample-add" ? "Adding…" : "Add sample data"}
            </Button>
            <Button
              variant="outline"
              disabled={!!busy}
              onClick={() =>
                run("sample-remove", async () => {
                  const n = await removeSampleData();
                  toast.success(n ? `Removed ${n} sample records` : "There was no sample data");
                  reload();
                })
              }
            >
              <Trash2 aria-hidden /> {busy === "sample-remove" ? "Removing…" : "Remove all sample data"}
            </Button>
          </div>
          {data.hasSample && <p className="mt-2 text-sm text-amber-ink">Sample data is currently in your app.</p>}
        </Section>

        <Section id="account" title="Account">
          <p className="mb-3 text-sm">
            Signed in as <strong>{data.email}</strong>
          </p>
          <Button
            variant="outline"
            onClick={async () => {
              await supabase().auth.signOut();
              router.replace("/login");
              router.refresh();
            }}
          >
            <LogOut aria-hidden /> Sign out
          </Button>
          <h3 className="mt-6 mb-1 font-semibold">Password</h3>
          <p className="mb-3 text-sm text-muted-foreground">
            Set or change the password you use with your Gmail on the sign-in page. Continue with Google always works too.
          </p>
          <PasswordForm submitLabel="Save password" onSaved={() => {}} />
        </Section>

        <DeleteAll onBackup={backupNow} busy={!!busy} onDone={reload} />
      </div>
    </>
  );
}

function Preferences({ settings, onSaved }: { settings: Awaited<ReturnType<typeof loadSettings>>; onSaved: () => void }) {
  const [warn, setWarn] = useState(String(settings.budget_warn_pct));
  const [days, setDays] = useState(String(settings.backup_reminder_days));
  const [saving, setSaving] = useState(false);
  const warnN = Number(warn);
  const daysN = Number(days);
  const valid = Number.isInteger(warnN) && warnN >= 1 && warnN <= 100 && Number.isInteger(daysN) && daysN >= 1 && daysN <= 365;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setSaving(true);
    const { error } = await supabase()
      .from("settings")
      .update({ budget_warn_pct: warnN, backup_reminder_days: daysN })
      .not("id", "is", null);
    setSaving(false);
    if (error) return toast.error(friendlyError(error));
    toast.success("Settings saved");
    onSaved();
  }

  return (
    <Section id="preferences" title="Preferences">
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="warn">Warn when a project budget reaches (%)</Label>
          <Input id="warn" inputMode="numeric" value={warn} onChange={(e) => setWarn(e.target.value)} aria-describedby="warn-hint" />
          <p id="warn-hint" className="mt-1 text-sm text-muted-foreground">
            Budget bars turn amber at this point (1–100).
          </p>
        </div>
        <div>
          <Label htmlFor="days">Remind me to back up every (days)</Label>
          <Input id="days" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} />
        </div>
        <div>
          <Button type="submit" disabled={!valid || saving}>
            {saving ? "Saving…" : "Save preferences"}
          </Button>
          {!valid && <p className="mt-1 text-sm text-brick">Use whole numbers: 1–100 for %, 1–365 for days.</p>}
        </div>
      </form>
    </Section>
  );
}

function Restore({ disabled, onDone }: { disabled: boolean; onDone: () => void }) {
  const [backup, setBackup] = useState<Backup | null>(null);
  const [mode, setMode] = useState<"merge" | "replace">("merge");
  const [step, setStep] = useState<string | null>(null);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      setBackup(readBackup(await f.text()));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't read that file.");
    }
  }

  async function restore() {
    if (!backup) return;
    if (mode === "replace" && !window.confirm("Replace deletes everything currently in the app, then loads the backup. Continue?")) return;
    try {
      const { restored, skipped } = await restoreBackup(backup, mode, setStep);
      toast.success(`Restored ${restored} records${skipped ? ` · ${skipped} skipped` : ""}`);
      setBackup(null);
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Restore failed.");
    } finally {
      setStep(null);
    }
  }

  const count = backup ? Object.values(backup.tables).reduce((n, rows) => n + (rows?.length ?? 0), 0) : 0;
  return (
    <div className="mt-5 border-t border-line pt-4">
      <h3 className="mb-2 font-semibold">Restore from a backup file</h3>
      {!backup ? (
        <label className={cn(buttonVariants({ variant: "outline" }), "cursor-pointer", disabled && "pointer-events-none opacity-50")}>
          <Upload className="size-4" aria-hidden /> Choose backup file (.json)
          <input type="file" accept=".json,application/json" className="sr-only" onChange={onFile} />
        </label>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm">
            Backup from <strong>{formatDate(String(backup.exported_at).slice(0, 10))}</strong> with {count} records.
          </p>
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 text-sm font-medium">How?</legend>
            <label className="flex min-h-11 items-center gap-3">
              <input type="radio" name="mode" className="size-5 accent-terracotta" checked={mode === "merge"} onChange={() => setMode("merge")} />
              <span>
                <strong>Merge</strong> — add what&apos;s missing, keep everything else
              </span>
            </label>
            <label className="flex min-h-11 items-center gap-3">
              <input type="radio" name="mode" className="size-5 accent-terracotta" checked={mode === "replace"} onChange={() => setMode("replace")} />
              <span>
                <strong>Replace</strong> — delete current data first, then load the backup
              </span>
            </label>
          </fieldset>
          <div className="flex flex-wrap gap-2">
            <Button onClick={restore} disabled={!!step} variant={mode === "replace" ? "destructive" : "default"}>
              {step ?? (mode === "replace" ? "Replace with backup" : "Merge backup")}
            </Button>
            <Button variant="ghost" onClick={() => setBackup(null)} disabled={!!step}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function DeleteAll({ onBackup, busy, onDone }: { onBackup: () => void; busy: boolean; onDone: () => void }) {
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    if (typed !== "DELETE") return;
    setDeleting(true);
    try {
      await deleteEverything({ reseed: true });
      toast.success("All your data was deleted.");
      setTyped("");
      onDone();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section id="delete" aria-labelledby="delete-title" className="rounded-xl border border-brick/50 bg-card p-5">
      <h2 id="delete-title" className="mb-2 text-xl font-semibold text-brick">
        Delete all my data
      </h2>
      <p className="mb-3 text-sm">
        Removes every project, expense, income, event, contact, tag and note. This can&apos;t be undone.{" "}
        <strong>Download a backup first</strong> so you can bring it back.
      </p>
      <Button variant="outline" onClick={onBackup} disabled={busy} className="mb-4">
        <DatabaseBackup aria-hidden /> Download backup first
      </Button>
      <form onSubmit={confirm} className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Label htmlFor="confirm-delete">Type DELETE to confirm</Label>
          <Input id="confirm-delete" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        </div>
        <Button type="submit" variant="destructive" disabled={typed !== "DELETE" || deleting}>
          <Trash2 aria-hidden /> {deleting ? "Deleting…" : "Delete everything"}
        </Button>
      </form>
    </section>
  );
}
