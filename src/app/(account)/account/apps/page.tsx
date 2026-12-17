import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { AppsPage } from "@/features/account/account-pages";

export const metadata = { title: "Apps" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <AppsPage />
    </Suspense>
  );
}
