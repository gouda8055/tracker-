"use client";

import { useState } from "react";
import { Timer } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Card, ErrorBox, Loading } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { useData } from "@/lib/use-data";
import { cn } from "@/lib/utils";
import { loadRoomsSettings, saveRoomsSettings, type RoomsSettings } from "./settings";

const EXPIRY = [
  { label: "1 hour", hours: 1 },
  { label: "24 hours", hours: 24 },
  { label: "7 days", hours: 24 * 7 },
  { label: "30 days", hours: 24 * 30 },
  { label: "Never", hours: 0 },
];

/** Settings that only apply to the Rooms app. */
export function RoomsSettingsPage() {
  const { data, loading, error } = useData(loadRoomsSettings, []);
  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox message={error ?? "Could not load your Rooms settings."} />;
  return <SettingsForm initial={data} />;
}

function SettingsForm({ initial }: { initial: RoomsSettings }) {
  const [values, setValues] = useState(initial);
  const [busy, setBusy] = useState(false);
  const supported = typeof window !== "undefined" && "Notification" in window;

  async function save(next: RoomsSettings, message: string) {
    const before = values;
    setValues(next);
    setBusy(true);
    try {
      await saveRoomsSettings(next);
      toast.success(message);
    } catch (e) {
      setValues(before);
      toast.error(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleNotify() {
    if (!values.notify_messages && supported && Notification.permission !== "granted") {
      const answer = await Notification.requestPermission();
      if (answer !== "granted") {
        toast.error("Your browser blocked notifications. Allow them for this site in the browser settings, then try again.");
        return;
      }
    }
    save({ ...values, notify_messages: !values.notify_messages }, values.notify_messages ? "Notifications off" : "Notifications on");
  }

  return (
    <div className="max-w-3xl">
      <PageHeader title="Rooms settings" description="These settings apply only to the Rooms app." />
      <div className="grid gap-5">
        <Card title="New rooms">
          <p className="mb-3 text-sm text-muted-foreground">The auto-delete time picked for you when you make a room.</p>
          <div role="group" aria-label="Default auto-delete time" className="grid max-w-lg grid-cols-5 gap-1 rounded-full border border-input p-1">
            {EXPIRY.map((o) => {
              const on = values.default_expiry_hours === o.hours;
              return (
                <button
                  key={o.label}
                  type="button"
                  aria-pressed={on}
                  disabled={busy}
                  onClick={() => save({ ...values, default_expiry_hours: o.hours }, `New rooms now delete after ${o.label.toLowerCase()}`)}
                  className={cn(
                    "min-h-11 rounded-full px-1 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring",
                    on ? "bg-primary text-primary-foreground" : "hover:bg-muted",
                  )}
                >
                  {o.label}
                </button>
              );
            })}
          </div>
          <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
            <Timer className="size-4 shrink-0" aria-hidden />
            Shared files are always deleted 7 days after upload, whatever you pick here.
          </p>
        </Card>

        <Card title="Notifications">
          <div className="flex flex-wrap items-center gap-4">
            <div className="min-w-0 flex-1 basis-64">
              <p className="font-semibold">New messages</p>
              <p className="text-sm text-muted-foreground">
                Show a notification on this device when someone posts in the room you have open and this tab is in the background.
              </p>
            </div>
            {supported ? (
              <Button variant={values.notify_messages ? "default" : "outline"} aria-pressed={values.notify_messages} disabled={busy} onClick={toggleNotify}>
                {values.notify_messages ? "On" : "Off"}
              </Button>
            ) : (
              <p className="text-sm text-muted-foreground">This browser can&apos;t show notifications.</p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
