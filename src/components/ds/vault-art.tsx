// Original decorative illustration (inline SVG, drawn for TrustVault): a document behind a vault
// door, with an audit trail of linked entries. Purely decorative, so it is hidden from assistive tech.
export function VaultArt({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 320 240"
      className={className}
      aria-hidden="true"
      focusable="false"
      fill="none"
    >
      <defs>
        <radialGradient id="tv-vault-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.28" />
          <stop offset="60%" stopColor="var(--rose)" stopOpacity="0.09" />
          <stop offset="100%" stopColor="var(--brand)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="tv-trace" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="var(--brand)" />
          <stop offset="100%" stopColor="var(--rose)" />
        </linearGradient>
      </defs>
      <g className="stroke-line-strong" strokeWidth="1">
        {Array.from({ length: 9 }, (_, i) => (
          <line
            key={`v${i}`}
            x1={i * 40}
            y1="0"
            x2={i * 40}
            y2="240"
            opacity="0.32"
          />
        ))}
        {Array.from({ length: 7 }, (_, i) => (
          <line
            key={`h${i}`}
            x1="0"
            y1={i * 40}
            x2="320"
            y2={i * 40}
            opacity="0.32"
          />
        ))}
      </g>
      <circle cx="196" cy="132" r="84" fill="url(#tv-vault-glow)" />
      {/* Animated encrypted packet flow from document through vault door into audit chain */}
      <path
        d="M128 84 L160 84 Q170 84 170 94 L170 118"
        stroke="url(#tv-trace)"
        strokeWidth="1.5"
        strokeDasharray="6 6"
        className="animate-dash-flow"
        opacity="0.7"
      />
      <path
        d="M236 100 L252 51"
        stroke="url(#tv-trace)"
        strokeWidth="1.5"
        strokeDasharray="5 5"
        className="animate-dash-flow"
        opacity="0.65"
      />
      {/* document */}
      <rect
        x="52"
        y="44"
        width="120"
        height="152"
        rx="10"
        className="fill-surface stroke-line-strong"
      />
      <rect x="70" y="66" width="64" height="8" rx="4" className="fill-ink" />
      {[90, 106, 122, 138, 154].map((y, i) => (
        <rect
          key={y}
          x="70"
          y={y}
          width={i % 2 ? 66 : 84}
          height="5"
          rx="2.5"
          className={i === 1 ? 'fill-brand/55' : 'fill-line-strong'}
        />
      ))}
      {/* vault door */}
      <circle
        cx="196"
        cy="132"
        r="54"
        className="fill-surface stroke-ink"
        strokeWidth="1.5"
      />
      <circle
        cx="196"
        cy="132"
        r="42"
        className="stroke-brand/65 animate-dial"
        style={{ transformOrigin: '196px 132px' }}
        strokeDasharray="3 5"
      />
      <circle
        cx="196"
        cy="132"
        r="29"
        className="stroke-rose/45 animate-dial-rev"
        style={{ transformOrigin: '196px 132px' }}
        strokeDasharray="2 7"
      />
      <circle cx="196" cy="124" r="10" className="fill-ink" />
      <path d="M191 130h10l3 20h-16z" className="fill-ink" />
      {/* audit chain */}
      {[0, 1, 2].map((i) => (
        <g
          key={i}
          className="animate-chain-pulse"
          style={{ animationDelay: `${i * 750}ms` }}
        >
          <rect
            x={252}
            y={40 + i * 36}
            width="48"
            height="22"
            rx="6"
            className="fill-surface stroke-line-strong"
          />
          <rect
            x={260}
            y={48 + i * 36}
            width="24"
            height="6"
            rx="3"
            className={i === 2 ? 'fill-brand' : 'fill-line-strong'}
          />
          <circle
            cx="291"
            cy={51 + i * 36}
            r="2.5"
            className={i === 2 ? 'fill-rose' : 'fill-success'}
          />
          {i < 2 && (
            <line
              x1="276"
              y1={62 + i * 36}
              x2="276"
              y2={76 + i * 36}
              className="stroke-brand/75"
            />
          )}
        </g>
      ))}
    </svg>
  );
}
