import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { ProjectDetail } from "@/features/projects/project-detail";

export const metadata = { title: "Project" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <ProjectDetail />
    </Suspense>
  );
}
