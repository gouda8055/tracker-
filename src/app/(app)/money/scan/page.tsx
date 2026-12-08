import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { PaymentScan } from "@/features/scan/payment-scan";

export const metadata = { title: "Scan payment screenshot" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <PaymentScan />
    </Suspense>
  );
}
