import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="surface-card animate-enter border-line bg-surface flex flex-col items-center justify-center gap-3.5 rounded-xl border border-dashed px-6 py-16 text-center">
      <span className="border-brand/25 bg-brand/8 text-brand flex size-12 items-center justify-center rounded-full border shadow-[0_0_24px_-8px_var(--brand)]">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="max-w-sm space-y-1">
        <p className="text-ink text-sm font-medium">{title}</p>
        {description && <p className="text-ink-muted text-sm">{description}</p>}
      </div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}
