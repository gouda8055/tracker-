import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { ProfilePage } from "@/features/account/account-pages";

export const metadata = { title: "Profile" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <ProfilePage />
    </Suspense>
  );
}
