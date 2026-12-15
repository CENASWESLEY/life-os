import { z } from 'zod'
import { annualReviewDraftSchema } from './model'
import type { AnnualReview } from './model'
import { persistentPhotos, photoScope } from './photos'

const schema = z.object({ entry: annualReviewDraftSchema, baseUpdatedAt: z.string() })
type Draft = { entry: AnnualReview; baseUpdatedAt: string }
const memory = new Map<string, Draft>()
const prefix = () => `life-os:annual-draft:${photoScope()}:`
const keyFor = (year: number) => `${prefix()}${year}`

/** Restore only this device's selected-year draft; untrusted sessions never read persistent drafts. */
export function readAnnualDraft(year: number): Draft | null {
  const key = keyFor(year)
  if (memory.has(key)) return memory.get(key)!
  if (!persistentPhotos()) return null
  try {
    const draft = schema.parse(JSON.parse(localStorage.getItem(key) || 'null'))
    return draft.entry.year === year ? draft : null
  } catch {
    return null
  }
}

/** Preserve incomplete yearly writing/checklists locally without marking them as saved Cloud records. */
export function writeAnnualDraft(year: number, draft: Draft): boolean {
  memory.set(keyFor(year), draft)
  if (!persistentPhotos()) return false
  try {
    localStorage.setItem(keyFor(year), JSON.stringify(draft))
    return true
  } catch {
    return false
  }
}

/** Remove a saved or explicitly discarded yearly draft in the active device namespace. */
export function removeAnnualDraft(year: number) {
  memory.delete(keyFor(year))
  if (persistentPhotos()) {
    try {
      localStorage.removeItem(keyFor(year))
    } catch {
      /* Saved records remain intact. */
    }
  }
}

/** Clear only annual drafts belonging to the active device, including memory-only drafts. */
export function clearAnnualDrafts() {
  const scope = prefix()
  for (const key of memory.keys()) if (key.startsWith(scope)) memory.delete(key)
  if (persistentPhotos())
    for (const key of Object.keys(localStorage))
      if (key.startsWith(scope)) localStorage.removeItem(key)
}
