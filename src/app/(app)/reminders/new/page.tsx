import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { ReminderEditor } from "@/features/reminders/reminder-editor";

export const metadata = { title: "New reminder" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <ReminderEditor />
    </Suspense>
  );
}
