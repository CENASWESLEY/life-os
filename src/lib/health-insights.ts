import type { Meal, Workout } from './model'
import { activities } from './fitness'
import { addDays } from './dates'

/** Resolve a legacy activity ID to its label while preserving manually entered exercise names. */
export const workoutTitle = (workout: Pick<Workout, 'activity'>) =>
  activities.find((item) => item.id === workout.activity)?.label || workout.activity
/** Sum recorded repetitions only; unrecorded sets do not imply a count. */
export const totalReps = (workout: Pick<Workout, 'sets'>) =>
  workout.sets.reduce((sum, value) => sum + value, 0)
/** Recognize supported Thai/English push-up names without treating all strength exercises as push-ups. */
export const isPushup = (workout: Pick<Workout, 'activity'>) =>
  /^(วิดพื้น|วิดพื้นมาตรฐาน|push[ -]?ups?)$/i.test(workout.activity.trim())

/** Parse positive repetitions separated by commas or whitespace; return null for invalid input. */
export function parseSets(value: string): number[] | null {
  if (!value.trim()) return []
  const tokens = value.trim().split(/[,，\s]+/)
  if (
    tokens.length > 100 ||
    tokens.some((token) => !/^\d+$/.test(token) || Number(token) < 1 || Number(token) > 10000)
  )
    return null
  return tokens.map(Number)
}

/** Summarize only entered calories and uploaded photo references; null means no calorie value is known. */
export function foodTotals(meals: Meal[]) {
  const known = meals.filter((meal) => meal.calories !== null)
  return {
    calories: known.length ? known.reduce((sum, meal) => sum + meal.calories!, 0) : null,
    known: known.length,
    unknown: meals.length - known.length,
    days: new Set(meals.map((meal) => meal.date)).size,
    photos: meals.filter((meal) => meal.photoId).length,
  }
}

/** Group normalized, case-insensitive titles and retain a representative source record for each group. */
export function mostFrequent<T>(items: T[], title: (item: T) => string) {
  const groups = new Map<string, { title: string; count: number; item: T }>()
  for (const item of items) {
    const name = title(item).trim().normalize('NFC').replace(/\s+/g, ' '),
      key = name.toLocaleLowerCase('th')
    const previous = groups.get(key)
    if (previous) previous.count++
    else groups.set(key, { title: name, count: 1, item })
  }
  return [...groups.values()].sort(
    (a, b) => b.count - a.count || a.title.localeCompare(b.title, 'th'),
  )
}

/** Count the longest streak of unique consecutive local calendar dates. */
export function longestRun(dates: string[]) {
  const unique = [...new Set(dates)].sort()
  let longest = 0,
    run = 0,
    previous = ''
  for (const date of unique) {
    run = previous && addDays(previous, 1) === date ? run + 1 : 1
    longest = Math.max(longest, run)
    previous = date
  }
  return longest
}
