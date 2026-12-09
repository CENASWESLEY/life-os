import { describe, expect, it } from 'vitest'
import { dragFrame } from './image-frame'

describe('cover image framing', () => {
  it('maps the dragged distance to the visible overflow at the selected zoom', () => {
    const frame = { x: 50, y: 50, zoom: 2 }
    // A square 100px viewport renders this square at 200px: 100px overflow.
    expect(dragFrame(frame, 20, -10, 100, 100, 200, 200)).toEqual({ x: 30, y: 60, zoom: 2 })
    expect(dragFrame(frame, 200, -200, 100, 100, 200, 200)).toEqual({ x: 0, y: 100, zoom: 2 })
  })
  it('keeps a fitted axis stable instead of dividing by zero', () => {
    expect(dragFrame({ x: 50, y: 50, zoom: 1 }, 20, 30, 100, 100, 200, 100)).toEqual({
      x: 30,
      y: 50,
      zoom: 1,
    })
  })
})
