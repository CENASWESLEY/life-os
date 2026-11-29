import { describe, expect, it } from 'vitest'
import { addDays, addMonths, monthDates, validDate, weekDates, timeLabel } from './dates'
import {
  agendaEntries,
  conflictingEntries,
  dataSchema,
  demoData,
  emptyData,
  newTask,
  toggleTask,
} from './model'
import { layoutEvents } from '../components/calendar'

describe('calendar dates', () => {
  it('uses unambiguous 24-hour labels and identifies the next midnight separately', () => {
    expect(timeLabel(0)).toBe('00:00')
    expect(timeLabel(720)).toBe('12:00')
    expect(timeLabel(1439)).toBe('23:59')
    expect(timeLabel(1440)).toBe('00:00 (+1 วัน)')
  })
  it('preserves local calendar days across month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28')
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29')
    expect(weekDates('2026-11-29')).toEqual([
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
      '2026-11-26',
      '2026-11-27',
      '2026-11-28',
      '2026-11-29',
    ])
  })
  it('rejects impossible dates and renders all month dates in complete weeks', () => {
    expect(validDate('2026-02-29')).toBe(false)
    expect(validDate('2024-02-29')).toBe(true)
    const days = monthDates('2026-11-28')
    expect(days.length % 7).toBe(0)
    expect(days).toContain('2026-11-01')
    expect(days).toContain('2026-11-30')
  })
})

describe('linked tasks and scheduling', () => {
  it('moving planned work leaves the hard deadline unchanged', () => {
    const data = emptyData(),
      task = {
        ...newTask(),
        title: 'ส่งงาน',
        dueDate: '2026-11-30',
        plannedDate: '2026-11-28',
        startTime: '13:00',
        duration: 90,
      }
    data.tasks.push(task)
    data.tasks[0] = { ...task, plannedDate: '2026-11-29' }
    const [entry] = agendaEntries(data)
    expect(entry.date).toBe('2026-11-29')
    expect(entry.end - entry.start).toBe(90)
    expect(data.tasks[0].dueDate).toBe('2026-11-30')
  })
  it('creates the next recurring task once when completing, undoing, then completing', () => {
    const data = emptyData(),
      task = {
        ...newTask(),
        title: 'อ่านหนังสือ',
        plannedDate: '2026-01-31',
        dueDate: '2026-01-31',
        recurrence: 'monthly' as const,
      }
    data.tasks = [task]
    const completed = toggleTask(data, task.id)
    expect(completed.tasks[1].plannedDate).toBe('2026-02-28')
    expect(completed.tasks[1].dueDate).toBe('2026-02-28')
    expect(completed.tasks[0].done).toBe(true)
    expect(toggleTask(toggleTask(completed, task.id), task.id).tasks).toHaveLength(2)
  })
  it('detects genuine overlaps while allowing adjacent events and separate dates', () => {
    const entries = agendaEntries(demoData('2026-11-28'))
    const task = entries.find((entry) => entry.source === 'task')!
    const touching = { ...task, id: 'touching', start: task.end, end: task.end + 30 }
    const nextDay = { ...task, id: 'next-day', date: '2026-11-29' }
    expect(conflictingEntries([task, touching, nextDay]).size).toBe(0)
    const overlapping = { ...task, id: 'overlap', start: task.start + 10 }
    expect(conflictingEntries([task, overlapping])).toEqual(new Set([task.id, 'overlap']))
    const placed = layoutEvents([task, overlapping, touching])
    expect(placed.find((item) => item.entry.id === 'overlap')!.lane).toBe(1)
    expect(placed.every((item) => item.columns >= 1)).toBe(true)
  })
  it('does not confuse two unrelated recurring tasks with the same title', () => {
    const data = emptyData()
    data.tasks = [
      { ...newTask(), title: 'อ่านหนังสือ', plannedDate: '2026-11-28', recurrence: 'daily' },
      { ...newTask(), title: 'อ่านหนังสือ', plannedDate: '2026-11-29', recurrence: 'daily' },
    ]
    const result = toggleTask(data, data.tasks[0].id)
    expect(result.tasks).toHaveLength(3)
    expect(result.tasks[2].seriesId).toBe(data.tasks[0].seriesId)
  })
})

describe('backups', () => {
  it('validates a complete backup and rejects broken references, duplicates, or times', () => {
    const data = demoData('2026-11-28')
    expect(dataSchema.safeParse(data).success).toBe(true)
    expect(dataSchema.safeParse({ ...data, goals: [] }).success).toBe(false)
    expect(dataSchema.safeParse({ ...data, tasks: [...data.tasks, data.tasks[0]] }).success).toBe(
      false,
    )
    expect(
      dataSchema.safeParse({ ...data, events: [{ ...data.events[0], endTime: '08:00' }] }).success,
    ).toBe(false)
    expect(
      dataSchema.safeParse({ ...data, events: [{ ...data.events[0], date: '2026-11-31' }] })
        .success,
    ).toBe(false)
    expect(
      dataSchema.safeParse({ ...data, notes: [{ ...data.notes[0], updatedAt: 'not-a-date' }] })
        .success,
    ).toBe(false)
  })
})
