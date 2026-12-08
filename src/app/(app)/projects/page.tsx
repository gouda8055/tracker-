import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { ProjectList } from "@/features/projects/project-list";

export const metadata = { title: "Projects" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <ProjectList />
    </Suspense>
  );
}
