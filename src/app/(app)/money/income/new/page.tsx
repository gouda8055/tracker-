import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { IncomeEditor } from "@/features/money/editors";

export const metadata = { title: "Add income" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <IncomeEditor />
    </Suspense>
  );
}
