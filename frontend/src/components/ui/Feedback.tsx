import type { ReactNode } from 'react';
import { Button } from './Button';

export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-md border border-border-subtle bg-surface-elevated px-4 py-8 text-center text-sm text-text-secondary"
    >
      {label}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-md border border-border-subtle bg-surface-elevated px-4 py-8 text-center">
      <p className="text-base font-medium text-text-primary">{title}</p>
      {description ? <p className="mt-1 text-sm text-text-muted">{description}</p> : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-status-error-text/30 bg-status-error-bg px-4 py-3 text-sm text-status-error-text"
    >
      <span>{message}</span>
      {onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </div>
  );
}

export type BadgeTone = 'success' | 'warning' | 'error' | 'info' | 'neutral';

const badgeToneClasses: Record<BadgeTone, string> = {
  success: 'bg-status-success-bg text-status-success-text border-status-success-text/20',
  warning: 'bg-status-warning-bg text-status-warning-text border-status-warning-text/20',
  error: 'bg-status-error-bg text-status-error-text border-status-error-text/20',
  info: 'bg-status-info-bg text-status-info-text border-status-info-text/20',
  neutral: 'bg-surface-secondary text-text-secondary border-border-subtle',
};

export function StatusBadge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-xs font-medium ${badgeToneClasses[tone]}`}
    >
      {children}
    </span>
  );
}
