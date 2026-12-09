import type { JournalEntry } from './model'
import { journalSchema } from './model'
import { persistentPhotos, photoScope } from './photos'

type Draft = { entry: JournalEntry; baseUpdatedAt: string }
const drafts = new Map<string, Draft>()
const prefix = () => `life-os:journal-draft:${photoScope()}:`
function draftKey(date: string) {
  return `${prefix()}${date}`
}
/** Read a valid draft from the active device/photo namespace; untrusted sessions only use memory. */
export function readDraft(date: string): Draft | null {
  const key = draftKey(date)
  if (drafts.has(key)) return drafts.get(key)!
  if (!persistentPhotos()) return null
  try {
    const raw = JSON.parse(localStorage.getItem(key) || 'null')
    if (!raw || typeof raw.baseUpdatedAt !== 'string') return null
    const entry = journalSchema.parse(raw.entry)
    return entry.date === date ? { entry, baseUpdatedAt: raw.baseUpdatedAt } : null
  } catch {
    return null
  }
}
/** Session-only devices never persist personal draft text to localStorage. */
export function writeDraft(date: string, draft: Draft): boolean {
  drafts.set(draftKey(date), draft)
  if (!persistentPhotos()) return false
  try {
    localStorage.setItem(draftKey(date), JSON.stringify(draft))
    return true
  } catch {
    return false
  }
}
/** Remove a saved or explicitly discarded draft without modifying journal records. */
export function removeDraft(date: string) {
  drafts.delete(draftKey(date))
  if (persistentPhotos()) {
    try {
      localStorage.removeItem(draftKey(date))
    } catch {
      /* Saved entries remain intact. */
    }
  }
}
/** Clear drafts in the active namespace only; drafts in other workspaces remain intact. */
export function clearJournalDrafts() {
  const scope = prefix()
  for (const key of drafts.keys()) if (key.startsWith(scope)) drafts.delete(key)
  if (!persistentPhotos()) return
  const keys = Object.keys(localStorage).filter((key) => key.startsWith(scope))
  for (const key of keys) localStorage.removeItem(key)
}
