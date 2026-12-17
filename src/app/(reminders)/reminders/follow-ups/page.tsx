import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { FollowUpsPage } from "@/features/reminders/follow-ups-page";

export const metadata = { title: "Follow-ups" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <FollowUpsPage />
    </Suspense>
  );
}
