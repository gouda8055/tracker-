import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { RoomsSettingsPage } from "@/features/rooms/rooms-settings-page";

export const metadata = { title: "Rooms settings" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <RoomsSettingsPage />
    </Suspense>
  );
}
