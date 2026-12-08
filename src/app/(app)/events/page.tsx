import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { EventsPage } from "@/features/events/events-page";

export const metadata = { title: "Events" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <EventsPage />
    </Suspense>
  );
}
