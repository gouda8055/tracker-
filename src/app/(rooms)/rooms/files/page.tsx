import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { SharedFilesPage } from "@/features/rooms/files-page";

export const metadata = { title: "Shared files" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <SharedFilesPage />
    </Suspense>
  );
}
