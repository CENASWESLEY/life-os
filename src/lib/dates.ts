/** Format a Date as YYYY-MM-DD using device-local calendar fields, never UTC. */
export function dateKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

/** Parse a calendar date at local noon to avoid midnight/DST boundary shifts. */
export function parseDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day, 12)
}

/** Validate YYYY-MM-DD syntax and reject impossible calendar dates. */
export function validDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && dateKey(parseDate(value)) === value
}

/** Advance a local calendar date without treating a day as a fixed millisecond duration. */
export function addDays(value: string, amount: number): string {
  const date = parseDate(value)
  date.setDate(date.getDate() + amount)
  return dateKey(date)
}

/** Advance calendar months, clamping the day to the last valid day of the destination month. */
export function addMonths(value: string, amount: number): string {
  const date = parseDate(value)
  const day = date.getDate()
  date.setDate(1)
  date.setMonth(date.getMonth() + amount)
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  date.setDate(Math.min(day, last))
  return dateKey(date)
}

/** Return the Monday starting the local week containing the supplied date. */
export function weekStart(value: string): string {
  const day = parseDate(value).getDay()
  return addDays(value, -(day === 0 ? 6 : day - 1))
}

/** Return all seven date keys in a Monday-first week. */
export function weekDates(value: string): string[] {
  return Array.from({ length: 7 }, (_, index) => addDays(weekStart(value), index))
}

/** Return complete Monday-first calendar rows, including adjacent-month filler days. */
export function monthDates(value: string): string[] {
  const first = `${value.slice(0, 7)}-01`
  const start = weekStart(first)
  const last = new Date(
    parseDate(value).getFullYear(),
    parseDate(value).getMonth() + 1,
    0,
  ).getDate()
  const count = Math.ceil((((parseDate(first).getDay() + 6) % 7) + last) / 7) * 7
  return Array.from({ length: count }, (_, index) => addDays(start, index))
}

/** Format a calendar key in Thai with Gregorian years; input is not an ISO timestamp. */
export function formatDate(
  value: string,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' },
): string {
  return new Intl.DateTimeFormat('th-TH-u-ca-gregory', options).format(parseDate(value))
}

/** Convert a validated 24-hour HH:mm value into minutes after midnight. */
export function minutes(time: string): number {
  const [hour, minute] = time.split(':').map(Number)
  return hour * 60 + minute
}

/** Format minutes after midnight as HH:mm, adding an explicit next-day suffix when needed. */
export function timeLabel(value: number): string {
  const day = Math.floor(value / 1440),
    minute = value % 1440
  const label = `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
  return day > 0 ? `${label} (+${day} วัน)` : label
}

/** Compute the next occurrence for an already selected recurrence rule. */
export function nextDate(
  value: string,
  recurrence: 'none' | 'daily' | 'weekly' | 'monthly',
): string {
  if (recurrence === 'monthly') return addMonths(value, 1)
  return addDays(value, recurrence === 'weekly' ? 7 : 1)
}

/** Format a duration in minutes using Thai hour/minute labels. */
export function humanDuration(value: number): string {
  if (value < 60) return `${value} นาที`
  const remainder = value % 60
  return `${Math.floor(value / 60)} ชม.${remainder ? ` ${remainder} นาที` : ''}`
}
