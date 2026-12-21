import { useState } from 'react'

/** Follow the current local day until a historical/future day is selected explicitly.
 * A midnight rollover updates an unpinned selection without resetting browsing history. */
export function useCalendarDate(today: string, initialDate = today) {
  const [selection, setSelection] = useState(() => ({ date: initialDate, today }))
  const date = selection.date === selection.today ? today : selection.date
  const selectDate = (next: string) => setSelection({ date: next, today })
  return [date, selectDate] as const
}
