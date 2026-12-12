import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { RemindersOverview } from "@/features/reminders/overview-page";

export const metadata = { title: "Reminders" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <RemindersOverview />
    </Suspense>
  );
}
