import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { ExpenseEditor } from "@/features/money/editors";

export const metadata = { title: "Add expense" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <ExpenseEditor />
    </Suspense>
  );
}
