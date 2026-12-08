import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { EventDetail } from "@/features/events/event-detail";

export const metadata = { title: "Event" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <EventDetail />
    </Suspense>
  );
}
