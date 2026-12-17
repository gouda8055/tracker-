import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { ReminderListPage } from "@/features/reminders/reminder-list-page";

export const metadata = { title: "Bills" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <ReminderListPage kind="bill" />
    </Suspense>
  );
}
