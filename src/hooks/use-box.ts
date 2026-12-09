import { useLayoutEffect, useRef, useState } from 'react'

/** Observe an element's content box and disconnect the observer on unmount. */
export function useBox<T extends HTMLElement>() {
  const ref = useRef<T>(null),
    [size, setSize] = useState({ width: 0, height: 0 })
  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize((previous) =>
        Math.abs(previous.width - width) < 1 && Math.abs(previous.height - height) < 1
          ? previous
          : { width, height },
      )
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  return { ref, ...size }
}
