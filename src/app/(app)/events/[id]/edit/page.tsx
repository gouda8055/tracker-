import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { EventEditor } from "@/features/events/event-editor";

export const metadata = { title: "Edit event" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <EventEditor edit />
    </Suspense>
  );
}
