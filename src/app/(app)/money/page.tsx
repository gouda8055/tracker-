import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { MoneyPage } from "@/features/money/money-page";

export const metadata = { title: "Money" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <MoneyPage />
    </Suspense>
  );
}
