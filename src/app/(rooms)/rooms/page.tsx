import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { RoomsPage } from "@/features/rooms/rooms-page";

export const metadata = { title: "My rooms" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <RoomsPage />
    </Suspense>
  );
}
