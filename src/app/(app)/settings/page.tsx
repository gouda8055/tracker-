import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { SettingsPage } from "@/features/settings/settings-page";

export const metadata = { title: "Settings" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <SettingsPage />
    </Suspense>
  );
}
