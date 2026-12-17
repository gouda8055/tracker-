import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { InvitesPage } from "@/features/rooms/invites-page";

export const metadata = { title: "Invites" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <InvitesPage />
    </Suspense>
  );
}
