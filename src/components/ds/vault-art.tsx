// Editorial architectural illustration drawn for TrustVault in Warm Editorial tones:
// layered archival folios guarded by a Forest-Green seal and linked audit entries.
export function VaultArt({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 320 240"
      className={className}
      aria-hidden="true"
      focusable="false"
      fill="none"
    >
      {/* Subtle sand folio backdrop */}
      <rect
        x="40"
        y="34"
        width="126"
        height="162"
        rx="12"
        className="fill-sand stroke-line-strong"
      />
      {/* Porcelain document plate */}
      <rect
        x="58"
        y="46"
        width="126"
        height="162"
        rx="12"
        className="fill-surface stroke-line-strong"
      />
      <rect x="78" y="70" width="66" height="8" rx="4" className="fill-brand" />
      {[96, 112, 128, 144, 160].map((y, i) => (
        <rect
          key={y}
          x="78"
          y={y}
          width={i % 2 ? 64 : 84}
          height="5"
          rx="2.5"
          className={i === 0 ? 'fill-sage' : 'fill-line'}
        />
      ))}
      {/* Deep charcoal sculptural lock medallion + forest green core */}
      <circle
        cx="196"
        cy="132"
        r="50"
        className="fill-ink stroke-surface"
        strokeWidth="2"
      />
      <circle
        cx="196"
        cy="132"
        r="34"
        className="fill-brand stroke-sage/50"
        strokeWidth="1.5"
      />
      <circle cx="196" cy="124" r="8" className="fill-sand" />
      <path d="M192 130h8l2.5 18h-13z" className="fill-sand" />
      {/* Linked audit entries */}
      {[0, 1, 2].map((i) => (
        <g
          key={i}
          className="animate-chain-pulse"
          style={{ animationDelay: `${i * 700}ms` }}
        >
          <rect
            x="252"
            y={42 + i * 38}
            width="46"
            height="24"
            rx="6"
            className="fill-surface stroke-line-strong"
          />
          <rect
            x="260"
            y={51 + i * 38}
            width="22"
            height="6"
            rx="3"
            className={i === 2 ? 'fill-brand' : 'fill-sage'}
          />
          <circle cx="289" cy={54 + i * 38} r="2.5" className="fill-success" />
          {i < 2 && (
            <line
              x1="275"
              y1={66 + i * 38}
              x2="275"
              y2={80 + i * 38}
              className="stroke-line-strong"
              strokeWidth="1.5"
            />
          )}
        </g>
      ))}
    </svg>
  );
}
