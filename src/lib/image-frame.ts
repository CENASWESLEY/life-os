import type { CSSProperties } from 'react'
import type { ImageFrame } from './appearance'

export const clamp = (value: number, min = 0, max = 100) => Math.min(max, Math.max(min, value))
export function frameStyle(frame: ImageFrame): CSSProperties {
  const point = `${frame.x}% ${frame.y}%`
  return { objectPosition: point, transformOrigin: point, scale: frame.zoom }
}
// object-fit: cover plus scale about the focal point keeps every edge filled.
export function dragFrame(
  frame: ImageFrame,
  dx: number,
  dy: number,
  width: number,
  height: number,
  naturalWidth: number,
  naturalHeight: number,
): ImageFrame {
  const cover = Math.max(width / naturalWidth, height / naturalHeight) * frame.zoom
  const overflowX = naturalWidth * cover - width,
    overflowY = naturalHeight * cover - height
  return {
    ...frame,
    x: overflowX > 0.5 ? clamp(frame.x - (dx / overflowX) * 100) : frame.x,
    y: overflowY > 0.5 ? clamp(frame.y - (dy / overflowY) * 100) : frame.y,
  }
}
