import { Tags } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export const metadata = { title: "Tags" };

export default function Page() {
  return <ComingSoon title="Tags" description="Labels you can put on anything." icon={Tags} step={7} />;
}
