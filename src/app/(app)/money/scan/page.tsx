import { Smartphone } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export const metadata = { title: "Scan payment screenshot" };

export default function Page() {
  return <ComingSoon title="Scan payment screenshot" description="Read a PhonePe, GPay or Paytm screenshot." icon={Smartphone} step={9} />;
}
