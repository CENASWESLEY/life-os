import type { CSSProperties } from 'react'
import type { ImageFrame } from './appearance'

/** Clamp focal percentages or other finite numeric values to an inclusive interval. */
export const clamp = (value: number, min = 0, max = 100) => Math.min(max, Math.max(min, value))
/** Convert a percentage-based focal point and zoom into matching object-position and transform-origin styles. */
export function frameStyle(frame: ImageFrame): CSSProperties {
  const point = `${frame.x}% ${frame.y}%`
  return { objectPosition: point, transformOrigin: point, scale: frame.zoom }
}
// object-fit: cover plus scale about the focal point keeps every edge filled.
/** Translate pointer movement into cover-image focal percentages while keeping the frame filled.
 * @param dx Horizontal pointer displacement in CSS pixels.
 * @param dy Vertical pointer displacement in CSS pixels.
 * @param width Visible frame width in CSS pixels.
 * @param height Visible frame height in CSS pixels.
 * @param naturalWidth Decoded source image width.
 * @param naturalHeight Decoded source image height.
 * @returns A new frame clamped to 0–100 percent; non-overflowing axes remain unchanged. */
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
