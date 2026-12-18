import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { AccessRequestsPage } from "@/features/account/access-requests-page";

export const metadata = { title: "Access requests" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <AccessRequestsPage />
    </Suspense>
  );
}
