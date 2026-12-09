/** Geometric gilding around the authored raster illustrations. */
export function ZodiacFrame() {
  return (
    <svg
      className="zodiac-frame"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="2.2" y="3" width="95.6" height="94" rx="1" />
      <rect x="3.5" y="4.7" width="93" height="90.6" rx=".7" />
      {[0, 90, 180, 270].map((angle) => (
        <g key={angle} transform={`rotate(${angle} 50 50)`}>
          <path d="M4 16V6h10M5 14C5 8 10 8 12 6M6 6c2 5 5 6 9 6M8 5c0 4 3 8 7 8" />
          <path d="M9 9l2 2-2 2-2-2z" />
        </g>
      ))}
    </svg>
  )
}
