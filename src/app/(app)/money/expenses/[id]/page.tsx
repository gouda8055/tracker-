import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { ExpenseEditor } from "@/features/money/editors";

export const metadata = { title: "Expense" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <ExpenseEditor edit />
    </Suspense>
  );
}
