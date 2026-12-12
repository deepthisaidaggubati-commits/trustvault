import { cn } from '@/lib/utils';

// Original TrustVault mark: a vault door (rounded square) with a keyhole. Inline SVG, no external asset.
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn(
        'size-6 shrink-0 transition-[transform,filter] duration-(--duration-fast) group-hover/logo:scale-105 group-hover/logo:drop-shadow-[0_0_8px_color-mix(in_oklab,var(--brand)_65%,transparent)]',
        className,
      )}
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
        'group/logo text-ink flex items-center gap-2 text-[0.9375rem] font-semibold tracking-[-0.01em]',
        className,
      )}
    >
      <LogoMark />
      <span className="transition-colors duration-(--duration-fast) group-hover/logo:text-brand">
        TrustVault
      </span>
    </span>
  );
}
