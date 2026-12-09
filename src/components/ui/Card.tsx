import type { HTMLAttributes, ReactNode } from "react";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

/** Elevated dark studio card container. */
export function Card({ children, className = "", ...props }: CardProps) {
  return (
    <div
      className={`rounded-xl border border-surface-700 bg-surface-900 shadow-sm ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  children,
  className = ""
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`border-b border-surface-700 px-5 py-4 ${className}`}>{children}</div>;
}

export function CardContent({
  children,
  className = ""
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`p-5 ${className}`}>{children}</div>;
}
