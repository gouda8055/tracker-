import { FolderKanban } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export const metadata = { title: "Projects" };

export default function Page() {
  return <ComingSoon title="Projects" description="Each project's budget and spending." icon={FolderKanban} step={3} />;
}
