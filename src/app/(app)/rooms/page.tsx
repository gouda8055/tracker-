import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { RoomsPage } from "@/features/rooms/rooms-page";

export const metadata = { title: "Rooms" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <RoomsPage />
    </Suspense>
  );
}
