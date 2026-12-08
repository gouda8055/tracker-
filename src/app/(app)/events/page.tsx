import { CalendarDays } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export const metadata = { title: "Events" };

export default function Page() {
  return <ComingSoon title="Events" description="Events you plan to attend or went to." icon={CalendarDays} step={4} />;
}
