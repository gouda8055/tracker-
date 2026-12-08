import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { EventEditor } from "@/features/events/event-editor";

export const metadata = { title: "Add event" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <EventEditor />
    </Suspense>
  );
}
