import { useEffect, useRef } from 'react'
import { AnimalMark } from './animal-mark'

const animals = ['dragon', 'tiger', 'rhino', 'otters'] as const
const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']

/** Decorative time wheel. CSS owns the motion and the 10-second animal sequence. */
export function MatrixClock({ motion }: { motion: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const sync = () => {
      if (ref.current) {
        ref.current.dataset.paused = String(document.hidden || !motion)
        document.documentElement.dataset.matrixPaused = String(document.hidden || !motion)
      }
    }
    document.addEventListener('visibilitychange', sync)
    sync()
    return () => {
      document.removeEventListener('visibilitychange', sync)
      delete document.documentElement.dataset.matrixPaused
    }
  }, [motion])
  return (
    <div className="matrix-clock-scene" ref={ref} aria-hidden="true">
      <div className="matrix-clock-position">
        <svg className="matrix-clock-wheel" viewBox="0 0 800 800" fill="none">
          <circle className="clock-ground" cx="400" cy="400" r="367" strokeWidth="56" />
          {[397, 389, 341, 331].map((r) => (
            <circle
              key={r}
              cx="400"
              cy="400"
              r={r}
              stroke="currentColor"
              strokeWidth={r === 389 ? 2 : 1}
            />
          ))}
          {Array.from({ length: 60 }, (_, i) => (
            <line
              key={i}
              x1="400"
              y1="18"
              x2="400"
              y2={i % 5 === 0 ? 46 : 30}
              stroke="currentColor"
              strokeWidth={i % 5 === 0 ? 2.5 : 1}
              transform={`rotate(${i * 6} 400 400)`}
            />
          ))}
          {numerals.map((n, i) => (
            <g key={n} transform={`rotate(${i * 30} 400 400)`}>
              <text x="400" y="80" fill="currentColor" stroke="none" textAnchor="middle">
                {n}
              </text>
              <path d="M 392 91 L 400 99 L 408 91 L 400 107 Z" stroke="currentColor" />
            </g>
          ))}
          <circle
            cx="400"
            cy="400"
            r="314"
            stroke="currentColor"
            strokeWidth="2"
            strokeDasharray="2 14"
          />
        </svg>
      </div>
      <div className="matrix-clock-animals">
        {animals.map((animal, index) => (
          <span
            key={animal}
            data-animal={animal}
            style={{ animationDelay: `${-40 + index * 10}s` }}
          >
            <AnimalMark animal={animal} />
          </span>
        ))}
      </div>
    </div>
  )
}
