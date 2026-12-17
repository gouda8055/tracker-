import { RemindersShell } from "@/features/reminders/reminders-shell";

/** The Reminders app's frame (its own menu + the app switcher). */
export default function RemindersLayout({ children }: LayoutProps<"/">) {
  return <RemindersShell>{children}</RemindersShell>;
}
