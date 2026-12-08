import { Contact } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export const metadata = { title: "Contacts" };

export default function Page() {
  return <ComingSoon title="Contacts" description="People you met and who to follow up with." icon={Contact} step={5} />;
}
