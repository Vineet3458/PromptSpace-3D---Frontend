import type { ReactNode } from "react";

export type BadgeVariant = "neutral" | "accent" | "success" | "warning" | "danger";

interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}

const variantClasses: Record<BadgeVariant, string> = {
  neutral: "border-surface-700 bg-surface-800 text-ink-secondary",
  accent: "border-accent-500/30 bg-accent-500/15 text-accent-400",
  success: "border-status-success/30 bg-status-success/15 text-status-success",
  warning: "border-status-warning/30 bg-status-warning/15 text-status-warning",
  danger: "border-status-danger/30 bg-status-danger/15 text-status-danger"
};

/** Compact semantic status or metadata pill. */
export function Badge({ variant = "neutral", children, className = "" }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${variantClasses[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
