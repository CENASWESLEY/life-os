import { describe, expect, it } from 'vitest'
import { mealIllustration } from './culinary-art'

describe('automatic meal artwork', () => {
  it('keeps the same artwork for a record across repeated views', () => {
    const meal = { id: 'shared-meal-record', mealType: 'lunch' as const }
    const first = mealIllustration(meal)
    expect(mealIllustration({ ...meal })).toBe(first)
    expect(first).toMatch(/images\/culinary\/(donburi|omurice|salmon-bento)\.webp$/)
  })
  it('uses more than one illustration for different records and a dessert for snacks', () => {
    const images = new Set(
      Array.from({ length: 30 }, (_, i) =>
        mealIllustration({ id: `meal-${i}`, mealType: 'lunch' }),
      ),
    )
    expect(images.size).toBe(3)
    expect(mealIllustration({ id: 'snack', mealType: 'snack' })).toMatch(/matcha-dessert\.webp$/)
  })
})
