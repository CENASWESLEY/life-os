import { addDays } from './dates'
import type { JournalEntry } from './model'

export const moods = [
  { id: 'great', label: 'ดีมาก', value: 5 },
  { id: 'good', label: 'ดี', value: 4 },
  { id: 'neutral', label: 'กลาง ๆ', value: 3 },
  { id: 'low', label: 'เหนื่อย', value: 2 },
  { id: 'hard', label: 'วันที่ยาก', value: 1 },
] as const

/** Create an unsaved daily entry whose deterministic identity is tied to its local calendar date. */
export function newJournal(date: string): JournalEntry {
  const now = new Date().toISOString()
  return {
    id: `daily-${date}`,
    date,
    title: '',
    body: '',
    mood: '',
    highlight: '',
    createdAt: now,
    updatedAt: now,
  }
}

/** Calendar-date prefixes avoid timezone shifts; days without an entry never imply a mood. */
export function summarizeJournal(entries: JournalEntry[], period: string) {
  const pages = entries
    .filter((entry) => entry.date.startsWith(period))
    .sort((a, b) => a.date.localeCompare(b.date))
  const distribution = moods.map((mood) => ({
    ...mood,
    count: pages.filter((page) => page.mood === mood.id).length,
  }))
  const recordedMoods = distribution.reduce((count, mood) => count + mood.count, 0)
  let longestStreak = 0,
    streak = 0,
    previous = ''
  for (const page of pages) {
    streak = previous && addDays(previous, 1) === page.date ? streak + 1 : 1
    longestStreak = Math.max(streak, longestStreak)
    previous = page.date
  }
  return {
    pages,
    distribution,
    recordedMoods,
    longestStreak,
    highlights: pages.filter((page) => page.highlight),
    topMood: recordedMoods
      ? [...distribution].sort((a, b) => b.count - a.count || b.value - a.value)[0]
      : null,
  }
}
