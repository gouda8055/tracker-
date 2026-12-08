import { ReceiptIndianRupee } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export const metadata = { title: "Add expense" };

export default function Page() {
  return <ComingSoon title="Add expense" description="Record money you spent." icon={ReceiptIndianRupee} step={3} />;
}
