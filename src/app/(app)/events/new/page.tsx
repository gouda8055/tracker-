import { CalendarPlus } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export const metadata = { title: "Add event" };

export default function Page() {
  return <ComingSoon title="Add event" description="Something you will attend." icon={CalendarPlus} step={4} />;
}
