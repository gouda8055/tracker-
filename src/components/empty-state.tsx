import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/** Friendly message shown when a list has nothing in it yet. */
export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-line bg-card px-6 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-muted text-terracotta-ink">
        <Icon className="size-6" aria-hidden />
      </span>
      <h2 className="text-xl font-semibold text-ink">{title}</h2>
      {children && <div className="max-w-md text-muted-foreground">{children}</div>}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}
