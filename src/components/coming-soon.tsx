import type { LucideIcon } from "lucide-react";
import { PageHeader } from "./page-header";
import { EmptyState } from "./empty-state";

/** Temporary page used until the real feature is built in a later step. */
export function ComingSoon({
  title,
  description,
  icon,
  step,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  step: number;
}) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <EmptyState icon={icon} title="Nothing here yet">
        This page will be built in step {step}.
      </EmptyState>
    </>
  );
}
