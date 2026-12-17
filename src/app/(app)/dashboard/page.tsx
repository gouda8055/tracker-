import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { Dashboard } from "@/features/dashboard/dashboard";

export const metadata = { title: "Dashboard" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Dashboard />
    </Suspense>
  );
}
