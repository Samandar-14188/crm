import * as React from "react";
import { cn } from "@/lib/utils";

export type StatusTone = "emerald" | "rose" | "amber" | "slate" | "blue";

const TONE_CLASSES: Record<
  StatusTone,
  { wrapper: string; dot: string }
> = {
  emerald: {
    wrapper:
      "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-300",
    dot: "bg-emerald-500 dark:bg-emerald-400",
  },
  rose: {
    wrapper:
      "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:border-rose-400/25 dark:bg-rose-500/15 dark:text-rose-300",
    dot: "bg-rose-500 dark:bg-rose-400",
  },
  amber: {
    wrapper:
      "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:border-amber-400/25 dark:bg-amber-500/15 dark:text-amber-300",
    dot: "bg-amber-500 dark:bg-amber-400",
  },
  slate: {
    wrapper:
      "border-slate-400/25 bg-slate-500/10 text-slate-600 dark:border-slate-500/30 dark:bg-slate-500/15 dark:text-slate-300",
    dot: "bg-slate-400 dark:bg-slate-400",
  },
  blue: {
    wrapper:
      "border-blue-500/25 bg-blue-500/10 text-blue-700 dark:border-blue-400/25 dark:bg-blue-500/15 dark:text-blue-300",
    dot: "bg-blue-500 dark:bg-blue-400",
  },
};

interface StatusPillProps {
  label: string;
  tone?: StatusTone;
  className?: string;
}

/**
 * Modern pill badge with a colored status dot.
 */
export function StatusPill({
  label,
  tone = "slate",
  className,
}: StatusPillProps) {
  const styles = TONE_CLASSES[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        styles.wrapper,
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", styles.dot)} />
      {label}
    </span>
  );
}
