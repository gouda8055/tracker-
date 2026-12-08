import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { TagsPage } from "@/features/search/tags-page";

export const metadata = { title: "Tags" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <TagsPage />
    </Suspense>
  );
}
