import { describe, expect, it } from 'vitest'
import { annualReviewDraftSchema, annualReviewSchema, dataSchema, emptyData } from './model'
import { annualProgress, applyAnnualReview, newAnnualReview } from './annual-review'
import { decode, encode, mergeMissing } from './cloud/records'
import { journalBookHTML } from './journal-book'

describe('annual reflections and intentions', () => {
  it('opens old JSON without annual data and validates year-bound identities', () => {
    const legacy: Record<string, unknown> = { ...emptyData() }
    delete legacy.annualReviews
    expect(dataSchema.parse(legacy).annualReviews).toEqual([])
    expect(annualReviewDraftSchema.safeParse(newAnnualReview(2026)).success).toBe(true)
    expect(annualReviewSchema.safeParse(newAnnualReview(2026)).success).toBe(false)
    expect(
      annualReviewSchema.safeParse({ ...newAnnualReview(2026), reflection: 'A year', year: 2027 })
        .success,
    ).toBe(false)
  })

  it('retains independent years and refuses stale revisions without changing the saved review', () => {
    const before = emptyData()
    const original = {
      ...newAnnualReview(2026),
      reflection: 'Original',
      updatedAt: '2026-12-15T12:00:00.000Z',
    }
    const first = applyAnnualReview(before, original, '')!
    const second = applyAnnualReview(
      first,
      { ...newAnnualReview(2027), reflection: 'Next year' },
      '',
    )!
    expect(second.annualReviews).toHaveLength(2)
    const replacement = { ...original, reflection: 'Edited', updatedAt: '2026-12-15T12:00:01.000Z' }
    expect(applyAnnualReview(second, replacement, '')).toBeNull()
    expect(
      applyAnnualReview(second, replacement, original.updatedAt)?.annualReviews.find(
        (review) => review.year === 2026,
      )?.reflection,
    ).toBe('Edited')
    expect(second.annualReviews.find((review) => review.year === 2026)?.reflection).toBe('Original')
  })

  it('counts completed intentions and rejects duplicate or unnamed checklist entries', () => {
    const entry = {
      ...newAnnualReview(2026),
      goals: [
        { id: 'one', title: 'Read', done: true },
        { id: 'two', title: 'Train', done: false },
      ],
    }
    expect(annualProgress(entry)).toEqual({ done: 1, total: 2, percent: 50 })
    expect(annualProgress(newAnnualReview(2026)).percent).toBe(0)
    expect(
      annualReviewSchema.safeParse({ ...entry, goals: [entry.goals[0], entry.goals[0]] }).success,
    ).toBe(false)
    expect(
      annualReviewSchema.safeParse({ ...entry, goals: [{ id: 'empty', title: ' ', done: false }] })
        .success,
    ).toBe(false)
  })

  it('round-trips and migrates annual records through the same Cloud/JSON schema', () => {
    const local = emptyData()
    local.annualReviews = [{ ...newAnnualReview(2026), reflection: 'My year' }]
    expect(decode(encode(local)).annualReviews).toEqual(local.annualReviews)
    expect(mergeMissing(local, emptyData()).annualReviews).toEqual(local.annualReviews)
    const restored = dataSchema.parse(JSON.parse(JSON.stringify(local)))
    expect(restored.annualReviews[0].reflection).toBe('My year')
  })

  it('exports a saved reflection and checklist as escaped book content', () => {
    const entry = {
      ...newAnnualReview(2026),
      reflection: '<script>unsafe</script>',
      goals: [{ id: 'goal', title: '<img onerror=bad>', done: true }],
    }
    const html = journalBookHTML('Owner', '2026', [], entry)
    expect(html).toContain('ทบทวนปี 2026')
    expect(html).toContain('☑ &lt;img onerror=bad&gt;')
    expect(html).toContain('&lt;script&gt;unsafe&lt;/script&gt;')
    expect(html).not.toContain('<script>unsafe')
  })
})
