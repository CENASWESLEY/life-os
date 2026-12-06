import { useEffect, useRef } from 'react'

/** The static mask exposes only a narrow rim; only the internal light texture rotates. */
export function GildedBorder() {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const node = ref.current
    if (!node) return
    let visible = true
    const sync = () => {
      node.dataset.paused = String(document.hidden || !visible)
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })
    observer.observe(node)
    document.addEventListener('visibilitychange', sync)
    sync()
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])
  return (
    <span ref={ref} className="gilded-border" aria-hidden="true">
      <i />
    </span>
  )
}
