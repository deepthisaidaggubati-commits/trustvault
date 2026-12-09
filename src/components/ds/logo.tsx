import { cn } from '@/lib/utils';

// Original TrustVault mark: a vault door (rounded square) with a keyhole. Inline SVG, no external asset.
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn('size-6 shrink-0', className)}
      aria-hidden="true"
      focusable="false"
    >
      <rect
        x="1.5"
        y="1.5"
        width="21"
        height="21"
        rx="6"
        className="fill-ink"
      />
      <circle cx="12" cy="10" r="3" className="fill-canvas" />
      <path d="M10.6 12h2.8l.9 5.5h-4.6z" className="fill-canvas" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'text-ink flex items-center gap-2 text-[0.9375rem] font-semibold tracking-[-0.01em]',
        className,
      )}
    >
      <LogoMark />
      <span>TrustVault</span>
    </span>
  );
}
