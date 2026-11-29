import { describe, expect, it } from 'vitest'
import { activities, estimateCalories } from './fitness'
import { dataSchema, demoData, mealSchema, workoutSchema } from './model'

describe('activity energy estimates', () => {
  it('uses gross MET energy and rejects invalid calculation inputs', () => {
    expect(estimateCalories(4.8, 70, 30)).toBe(168)
    expect(estimateCalories(3.8, 70, 60)).toBe(266)
    expect(estimateCalories(8.5, 70, 30)).toBe(298)
    expect(estimateCalories(4.8, 0, 30)).toBe(0)
    expect(estimateCalories(NaN, 70, 30)).toBe(0)
    expect(activities.find((item) => item.id === 'run')?.code).toBe('12030')
  })
  it('migrates older local data by defaulting new sections without dropping tasks', () => {
    const { workouts, meals, preferences, ...older } = demoData('2026-11-28')
    void workouts
    void meals
    void preferences
    const parsed = dataSchema.parse(older)
    expect(parsed.tasks).toHaveLength(6)
    expect(parsed.workouts).toEqual([])
    expect(parsed.meals).toEqual([])
    expect(parsed.preferences.theme).toBe('ivory')
  })
  it('distinguishes unknown food calories from an explicitly entered zero', () => {
    const meal = {
      id: 'm1',
      title: 'อาหาร',
      date: '2026-11-28',
      mealType: 'lunch',
      calories: null,
      photoId: '',
      notes: '',
      createdAt: new Date().toISOString(),
    }
    expect(mealSchema.parse(meal).calories).toBeNull()
    expect(mealSchema.parse({ ...meal, calories: 0 }).calories).toBe(0)
    expect(mealSchema.safeParse({ ...meal, calories: -100 }).success).toBe(false)
    expect(
      workoutSchema.safeParse({
        id: 'w1',
        date: '2026-11-28',
        activity: 'walk',
        met: 3.8,
        duration: 30,
        weight: 0,
        notes: '',
        createdAt: new Date().toISOString(),
      }).success,
    ).toBe(false)
  })
})
