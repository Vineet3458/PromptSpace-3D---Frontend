import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-accent-500 text-surface-950 font-semibold hover:bg-accent-400 disabled:bg-surface-800 disabled:text-ink-muted",
  secondary:
    "border border-surface-700 bg-surface-850 text-ink-primary hover:bg-surface-800 disabled:opacity-50",
  ghost: "text-ink-secondary hover:bg-surface-800 hover:text-ink-primary disabled:opacity-50",
  danger:
    "border border-status-danger/40 bg-status-danger/10 text-status-danger hover:bg-status-danger/20 disabled:opacity-50"
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 px-2.5 text-xs gap-1.5 rounded-md",
  md: "h-9 px-3.5 text-sm gap-2 rounded-lg"
};

/** Reusable studio action button with consistent dark theme states. */
export function Button({
  variant = "secondary",
  size = "md",
  icon,
  className = "",
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex cursor-pointer items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-400 disabled:cursor-not-allowed ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    >
      {icon}
      {children}
    </button>
  );
}
