import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export interface AuthFormLayoutProps {
  title: string;
  subtitle: string;
  footerPrompt: string;
  footerLinkText: string;
  footerTo: string;
  children: ReactNode;
}

export function AuthFormLayout({
  title,
  subtitle,
  footerPrompt,
  footerLinkText,
  footerTo,
  children,
}: AuthFormLayoutProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-surface-primary px-4 py-12 text-text-primary">
      <div className="w-full max-w-md rounded-lg border border-border-subtle bg-surface-elevated p-6 sm:p-8">
        <p className="text-xs font-medium uppercase tracking-wide text-text-muted">
          Event Ticket Booking
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-text-primary">{title}</h1>
        <p className="mt-1 text-sm text-text-secondary">{subtitle}</p>

        <div className="mt-6">{children}</div>

        <p className="mt-6 text-center text-sm text-text-secondary">
          {footerPrompt}{' '}
          <Link to={footerTo} className="font-medium text-accent-primary hover:underline">
            {footerLinkText}
          </Link>
        </p>
      </div>
    </main>
  );
}
