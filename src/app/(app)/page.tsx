import { LayoutDashboard } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { formatINR } from "@/lib/format";

export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" description="Your month at a glance." />

      <section className="mb-6 rounded-lg border border-line bg-card p-5">
        <h2 className="text-lg font-semibold">Welcome</h2>
        <p className="mt-1 text-muted-foreground">
          This is the first version of your tracker. Money will be shown like{" "}
          <span className="tabular font-medium text-ink">{formatINR(125000)}</span>.
        </p>
      </section>

      <EmptyState icon={LayoutDashboard} title="Your dashboard is empty">
        Once you add expenses, events and contacts, a summary of your month will appear here.
        Tap the <strong>+</strong> button to add your first item.
      </EmptyState>
    </>
  );
}
