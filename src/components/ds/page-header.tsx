import type { ReactNode } from 'react';

// Shared page title block: type and spacing carry the hierarchy, not colour.
export function PageHeader({
  title,
  description,
  actions,
  eyebrow,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  eyebrow?: ReactNode;
}) {
  return (
    <div className="animate-enter mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 space-y-1.5">
        {eyebrow && (
          <div className="text-ink-muted text-xs font-medium">{eyebrow}</div>
        )}
        <h1 className="font-display text-ink text-3xl font-medium tracking-[-0.02em] sm:text-[2rem]">
          {title}
        </h1>
        {description && (
          <p className="text-ink-muted max-w-2xl text-sm leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </div>
  );
}
