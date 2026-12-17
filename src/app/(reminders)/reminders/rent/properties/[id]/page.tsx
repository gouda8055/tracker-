import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { PropertyDetail } from "@/features/reminders/property-detail";

export const metadata = { title: "Property" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <PropertyDetail />
    </Suspense>
  );
}
