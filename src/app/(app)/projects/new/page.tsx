import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { ProjectEditor } from "@/features/projects/project-editor";

export const metadata = { title: "New project" };

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <ProjectEditor />
    </Suspense>
  );
}
