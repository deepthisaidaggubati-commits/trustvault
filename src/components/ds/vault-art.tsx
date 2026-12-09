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
      <g className="stroke-line-strong" strokeWidth="1">
        {Array.from({ length: 9 }, (_, i) => (
          <line
            key={`v${i}`}
            x1={i * 40}
            y1="0"
            x2={i * 40}
            y2="240"
            opacity="0.35"
          />
        ))}
        {Array.from({ length: 7 }, (_, i) => (
          <line
            key={`h${i}`}
            x1="0"
            y1={i * 40}
            x2="320"
            y2={i * 40}
            opacity="0.35"
          />
        ))}
      </g>
      {/* document */}
      <rect
        x="64"
        y="44"
        width="120"
        height="152"
        rx="10"
        className="fill-surface stroke-line-strong"
      />
      <rect x="82" y="66" width="64" height="8" rx="4" className="fill-ink" />
      {[90, 106, 122, 138, 154].map((y, i) => (
        <rect
          key={y}
          x="82"
          y={y}
          width={i % 2 ? 66 : 84}
          height="5"
          rx="2.5"
          className="fill-line-strong"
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
        r="40"
        className="stroke-line-strong"
        strokeDasharray="3 5"
      />
      <circle cx="196" cy="124" r="10" className="fill-ink" />
      <path d="M191 130h10l3 20h-16z" className="fill-ink" />
      {/* audit chain */}
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect
            x={252}
            y={40 + i * 36}
            width="44"
            height="22"
            rx="6"
            className="fill-surface stroke-line-strong"
          />
          <rect
            x={260}
            y={48 + i * 36}
            width="20"
            height="6"
            rx="3"
            className={i === 2 ? 'fill-brand' : 'fill-line-strong'}
          />
          {i < 2 && (
            <line
              x1="274"
              y1={62 + i * 36}
              x2="274"
              y2={76 + i * 36}
              className="stroke-ink"
            />
          )}
        </g>
      ))}
    </svg>
  );
}
