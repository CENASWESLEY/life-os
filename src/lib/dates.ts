export function dateKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function parseDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day, 12)
}

export function validDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && dateKey(parseDate(value)) === value
}

export function addDays(value: string, amount: number): string {
  const date = parseDate(value)
  date.setDate(date.getDate() + amount)
  return dateKey(date)
}

export function addMonths(value: string, amount: number): string {
  const date = parseDate(value)
  const day = date.getDate()
  date.setDate(1)
  date.setMonth(date.getMonth() + amount)
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  date.setDate(Math.min(day, last))
  return dateKey(date)
}

export function weekStart(value: string): string {
  const day = parseDate(value).getDay()
  return addDays(value, -(day === 0 ? 6 : day - 1))
}

export function weekDates(value: string): string[] {
  return Array.from({ length: 7 }, (_, index) => addDays(weekStart(value), index))
}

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

export function formatDate(
  value: string,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' },
): string {
  return new Intl.DateTimeFormat('th-TH-u-ca-gregory', options).format(parseDate(value))
}

export function minutes(time: string): number {
  const [hour, minute] = time.split(':').map(Number)
  return hour * 60 + minute
}

export function timeLabel(value: number): string {
  const day = Math.floor(value / 1440),
    minute = value % 1440
  const label = `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`
  return day > 0 ? `${label} (+${day} วัน)` : label
}

export function nextDate(
  value: string,
  recurrence: 'none' | 'daily' | 'weekly' | 'monthly',
): string {
  if (recurrence === 'monthly') return addMonths(value, 1)
  return addDays(value, recurrence === 'weekly' ? 7 : 1)
}

export function humanDuration(value: number): string {
  if (value < 60) return `${value} นาที`
  const remainder = value % 60
  return `${Math.floor(value / 60)} ชม.${remainder ? ` ${remainder} นาที` : ''}`
}
