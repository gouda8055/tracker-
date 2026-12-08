import { HandCoins } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export const metadata = { title: "Add income" };

export default function Page() {
  return <ComingSoon title="Add income" description="Record money you received." icon={HandCoins} step={3} />;
}
