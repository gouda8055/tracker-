import { ScanLine } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export const metadata = { title: "Scan business card" };

export default function Page() {
  return <ComingSoon title="Scan business card" description="Read a business card with your camera." icon={ScanLine} step={8} />;
}
