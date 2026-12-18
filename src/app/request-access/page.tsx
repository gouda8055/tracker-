import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { RequestAccess } from "@/features/access/request-access";

export const metadata = { title: "Request access" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <RequestAccess />
    </Suspense>
  );
}
