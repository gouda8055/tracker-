import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { ReminderListPage } from "@/features/reminders/reminder-list-page";

export const metadata = { title: "EMIs & loans" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <ReminderListPage kind="emi" />
    </Suspense>
  );
}
