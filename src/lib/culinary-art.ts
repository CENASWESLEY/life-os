import type { Meal } from './model'

/** Build a bundled culinary asset URL that also works below the GitHub Pages base path. */
export const culinaryArt = (name: string) =>
  `${import.meta.env.BASE_URL}images/culinary/${name}.webp`

const dishes = {
  breakfast: ['omurice', 'salmon-bento'],
  lunch: ['donburi', 'salmon-bento', 'omurice'],
  dinner: ['donburi', 'salmon-bento'],
  snack: ['matcha-dessert'],
} as const

/** A stable shuffle: the same record keeps its illustration across devices and reloads. */
export function mealIllustration(meal: Pick<Meal, 'id' | 'mealType'>): string {
  let hash = 2166136261
  for (const char of meal.id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0
  const pool = dishes[meal.mealType]
  return culinaryArt(pool[hash % pool.length])
}
