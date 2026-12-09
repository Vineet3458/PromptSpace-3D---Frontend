import type { ReactNode } from "react";
import { AlertTriangle, Inbox, Loader2 } from "lucide-react";

interface StatePanelProps {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}

/** Centered loading indicator panel for async views. */
export function LoadingState({
  title = "Loading workspace...",
  description = "Preparing studio panels and metadata."
}: Partial<StatePanelProps>) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center rounded-xl border border-surface-700 bg-surface-900/60 px-6 py-14 text-center"
    >
      <Loader2 className="h-7 w-7 animate-spin text-accent-400" />
      <h2 className="mt-3 text-sm font-semibold text-ink-primary">{title}</h2>
      <p className="mt-1 max-w-md text-xs text-ink-secondary">{description}</p>
    </div>
  );
}

/** Empty state panel shown when a list or search returns no items. */
export function EmptyState({ title, description, action, icon }: StatePanelProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-surface-700 bg-surface-900/40 px-6 py-14 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full border border-surface-700 bg-surface-850 text-ink-secondary">
        {icon ?? <Inbox className="h-5 w-5" />}
      </div>
      <h2 className="mt-3 text-sm font-semibold text-ink-primary">{title}</h2>
      <p className="mt-1 max-w-md text-xs text-ink-secondary">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Error state panel with clear recovery action. */
export function ErrorState({ title, description, action }: StatePanelProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-xl border border-status-danger/40 bg-status-danger/5 px-6 py-14 text-center"
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-full border border-status-danger/40 bg-status-danger/10 text-status-danger">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h2 className="mt-3 text-sm font-semibold text-ink-primary">{title}</h2>
      <p className="mt-1 max-w-md text-xs text-ink-secondary">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
