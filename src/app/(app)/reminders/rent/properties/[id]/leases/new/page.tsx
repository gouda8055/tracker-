import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { LeaseEditor } from "@/features/reminders/lease-editor";

export const metadata = { title: "Add tenant" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <LeaseEditor />
    </Suspense>
  );
}
