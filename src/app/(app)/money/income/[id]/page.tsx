import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { IncomeEditor } from "@/features/money/editors";

export const metadata = { title: "Income" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <IncomeEditor edit />
    </Suspense>
  );
}
