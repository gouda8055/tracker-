import { Settings } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export const metadata = { title: "Settings" };

export default function Page() {
  return <ComingSoon title="Settings" description="Backups, sample data and your account." icon={Settings} step={10} />;
}
