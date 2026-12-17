import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { SecurityPage } from "@/features/account/account-pages";

export const metadata = { title: "Sign-in & security" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <SecurityPage />
    </Suspense>
  );
}
