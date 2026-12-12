import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { ReminderListPage } from "@/features/reminders/reminder-list-page";

export const metadata = { title: "Renewals" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <ReminderListPage kind="renewal" />
    </Suspense>
  );
}
