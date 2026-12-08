import { UserPlus } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export const metadata = { title: "Add contact" };

export default function Page() {
  return <ComingSoon title="Add contact" description="Type in a person's details." icon={UserPlus} step={5} />;
}
