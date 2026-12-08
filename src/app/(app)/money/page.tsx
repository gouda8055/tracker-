import { IndianRupee } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export const metadata = { title: "Money" };

export default function Page() {
  return <ComingSoon title="Money" description="Expenses and income for your projects." icon={IndianRupee} step={3} />;
}
