type Animal = 'dragon' | 'tiger' | 'rhino' | 'otters'

/** Small outline marks, all drawn with the same unfilled stroke. */
export function AnimalMark({ animal }: { animal: Animal }) {
  return (
    <svg
      className="animal-outline-mark"
      viewBox="0 0 40 40"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {animal === 'dragon' ? (
        <>
          <path d="m18 12-2-6 5 3 4-5 1 8 6 5-2 5 4 3-8 3-5-2-3 4-8 2-5-3 1-4 5-2 2-5 5-6Z" />
          <path d="m12 19-5-1 2-4 6-1M25 12l4-6M30 21l6-2M27 28l7 4M18 30l2 5-7-1M8 26l5 1 3-3" />
          <path d="m20 17 4 1-2 2M17 12l2 3M28 25l-5-2" />
        </>
      ) : animal === 'tiger' ? (
        <>
          <path d="M11 12C4 4 3 18 8 18M29 12c7-8 8 6 3 6M11 12c5-4 13-4 18 0l4 8c2 9-5 15-13 15S5 29 7 20l4-8Z" />
          <path d="M15 20h1m8 0h1M17 26l3 2 3-2-3-2-3 2ZM20 28v3m0 0-4-1m4 1 4-1M20 10v8m-5-7 2 5m8-5-2 5M8 22l5 2m-5 3 5-1m19-4-5 2m5 3-5-1" />
        </>
      ) : animal === 'rhino' ? (
        <>
          <path d="M7 19c0-7 6-10 14-9l3-5 3 7 5 4 3 9-3 5H14l-7-5v-6Z" />
          <path d="m8 20-5-9-1 12 6 3M14 13l2-8 4 5M26 15l2 4M13 22l2-1m12 4h3M15 29l-2 6m14-5 2 5" />
        </>
      ) : (
        <>
          <path d="M9 15c-5-6-8 3-3 5M31 15c5-6 8 3 3 5M10 15c5-5 15-5 20 0l4 9c1 8-7 12-14 12S5 32 6 24l4-9Z" />
          <path d="m13 22 1-1m12 1-1-1M17 27l3 2 3-2-3-2-3 2ZM20 29v3m0 0-4-1m4 1 4-1M6 26l7 1M4 30l8-1m22-3-7 1m9 3-8-1" />
        </>
      )}
    </svg>
  )
}
