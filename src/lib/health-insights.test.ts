import { describe, expect, it } from 'vitest'
import { dataSchema, demoData, mealSchema, workoutSchema } from './model'
import { foodTotals, longestRun, mostFrequent, parseSets, totalReps } from './health-insights'
import { decode, encode } from './cloud/records'

describe('health journal data and summaries', () => {
  it('round-trips training load separately from legacy body weight and keeps old records valid', () => {
    const data = demoData('2026-12-06')
    const entry = workoutSchema.parse({
      id: 'bench',
      activity: 'Bench Press',
      date: '2026-12-06',
      sets: [12, 10, 8],
      loadKg: 22.5,
      weight: 70,
      notes: '',
      createdAt: '2026-12-06T03:00:00.000Z',
    })
    data.workouts = [entry, workoutSchema.parse({ ...entry, id: 'old', loadKg: undefined })]
    const restored = dataSchema.parse(JSON.parse(JSON.stringify(data)))
    expect(restored.workouts[0]).toMatchObject({ loadKg: 22.5, weight: 70, sets: [12, 10, 8] })
    expect(restored.workouts[1].loadKg).toBeUndefined()
    expect(decode(encode(restored)).workouts).toEqual(restored.workouts)
    for (const loadKg of [-1, 2001, Infinity])
      expect(workoutSchema.safeParse({ ...entry, loadKg }).success).toBe(false)
  })
  it('reads old exercise and meal logs without inventing times or repetitions', () => {
    const old = demoData('2026-11-28')
    const createdAt = '2026-11-28T03:00:00.000Z'
    const parsed = dataSchema.parse({
      ...old,
      workouts: [
        {
          id: 'old-workout',
          activity: 'walk',
          date: '2026-11-28',
          duration: 30,
          met: 3.8,
          weight: 70,
          notes: 'เดิม',
          createdAt,
        },
      ],
      meals: [
        {
          id: 'old-meal',
          title: 'ข้าว',
          date: '2026-11-28',
          mealType: 'lunch',
          calories: null,
          photoId: 'photo-1',
          notes: '',
          createdAt,
        },
      ],
    })
    expect(parsed.workouts[0]).toMatchObject({
      duration: 30,
      met: 3.8,
      weight: 70,
      sets: [],
      time: '',
    })
    expect(parsed.meals[0]).toMatchObject({ time: '', photoId: 'photo-1', calories: null })
    expect(parsed.tasks).toEqual(old.tasks)
  })
  it('records arbitrary exercise names and exact sets with no weight, duration or calorie inputs', () => {
    const sets = parseSets('30, 30, 30, 30')!
    const workout = workoutSchema.parse({
      id: 'pushups',
      activity: 'วิดพื้น',
      date: '2026-11-28',
      sets,
      notes: '',
      createdAt: '2026-11-28T03:00:00.000Z',
    })
    expect(totalReps(workout)).toBe(120)
    expect(workout.duration).toBe(0)
    expect(workout.weight).toBeNull()
    expect(parseSets('')).toEqual([])
    expect(parseSets('30，25 20')).toEqual([30, 25, 20])
    for (const value of ['30, -1', '30, 2.5', '0', 'abc', '10001'])
      expect(parseSets(value)).toBeNull()
    expect(workoutSchema.safeParse({ ...workout, time: '25:00' }).success).toBe(false)
  })
  it('keeps unknown calories distinct from zero and ranks normalized exact names', () => {
    const base = {
      date: '2026-11-28',
      mealType: 'lunch',
      photoId: '',
      notes: '',
      createdAt: '2026-11-28T03:00:00.000Z',
    }
    const meals = [
      mealSchema.parse({ ...base, id: 'a', title: 'ข้าว  ไข่เจียว', calories: null }),
      mealSchema.parse({ ...base, id: 'b', title: 'ข้าว ไข่เจียว', calories: 450 }),
      mealSchema.parse({ ...base, id: 'c', title: 'น้ำ', calories: 0 }),
    ]
    expect(foodTotals(meals)).toMatchObject({ calories: 450, known: 2, unknown: 1, days: 1 })
    expect(foodTotals([meals[0]]).calories).toBeNull()
    expect(foodTotals([meals[2]]).calories).toBe(0)
    expect(mostFrequent(meals, (item) => item.title)[0]).toMatchObject({
      title: 'ข้าว ไข่เจียว',
      count: 2,
    })
  })
  it('counts consecutive distinct recording days across month and year boundaries', () => {
    expect(longestRun(['2027-01-02', '2026-12-31', '2027-01-01', '2027-01-01', '2027-01-05'])).toBe(
      3,
    )
    expect(longestRun([])).toBe(0)
  })
})
