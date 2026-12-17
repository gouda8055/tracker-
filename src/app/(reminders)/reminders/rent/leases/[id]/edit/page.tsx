import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { LeaseEditor } from "@/features/reminders/lease-editor";

export const metadata = { title: "Edit lease" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <LeaseEditor edit />
    </Suspense>
  );
}
