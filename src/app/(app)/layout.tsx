import { TrackerShell } from "@/components/shell/tracker-shell";

/** The Tracker app's frame (its own menu + the app switcher). */
export default function TrackerLayout({ children }: LayoutProps<"/">) {
  return <TrackerShell>{children}</TrackerShell>;
}
