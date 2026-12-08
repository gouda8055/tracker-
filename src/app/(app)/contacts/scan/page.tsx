import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { CardScan } from "@/features/scan/card-scan";

export const metadata = { title: "Scan business card" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <CardScan />
    </Suspense>
  );
}
