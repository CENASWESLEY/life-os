import { annualReviewDraftSchema, annualReviewSchema } from './model'
import type { AnnualReview, LifeData } from './model'

/** Create an unsaved review tied to the selected calendar year, with no inferred achievements.
 * @throws For a non-integer year outside 1900–9999. */
export function newAnnualReview(year: number): AnnualReview {
  const now = new Date().toISOString()
  return annualReviewDraftSchema.parse({
    id: `annual-${year}`,
    year,
    reflection: '',
    wins: '',
    lessons: '',
    goals: [],
    createdAt: now,
    updatedAt: now,
  })
}

/** Recheck the saved revision at the mutation boundary before replacing a single year's review.
 * @returns A new snapshot, or null when a newer saved revision must be opened first. */
export function applyAnnualReview(
  data: LifeData,
  entry: AnnualReview,
  expectedUpdatedAt: string,
): LifeData | null {
  const validated = annualReviewSchema.parse(entry)
  const current = data.annualReviews.find((review) => review.year === validated.year)
  if ((current?.updatedAt || '') !== expectedUpdatedAt) return null
  return {
    ...data,
    annualReviews: [
      ...data.annualReviews.filter((review) => review.year !== validated.year),
      validated,
    ],
  }
}

/** Count checked yearly intentions; an empty checklist has zero progress rather than a completed year. */
export function annualProgress(entry: AnnualReview) {
  const done = entry.goals.filter((goal) => goal.done).length
  return {
    done,
    total: entry.goals.length,
    percent: entry.goals.length ? Math.round((100 * done) / entry.goals.length) : 0,
  }
}
