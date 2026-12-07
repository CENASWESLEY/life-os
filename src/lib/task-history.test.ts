import { describe, expect, it } from 'vitest'
import { newTask } from './model'
import {
  completedByMonth,
  taskCompletedDay,
  taskHistoryRows,
  taskHistoryStats,
} from './task-history'

const task = (id: string, createdAt: string, completedAt = '') => ({
  ...newTask(),
  id,
  title: id,
  createdAt,
  completedAt,
  done: !!completedAt,
})
const created = new Date(2025, 10, 1, 12).toISOString()
const december = new Date(2026, 11, 1, 0, 30).toISOString()
const november = new Date(2026, 10, 30, 23, 59).toISOString()

describe('task review periods', () => {
  it('uses local completion days at the month boundary', () => {
    expect(taskCompletedDay(task('midnight', created, december))).toBe('2026-12-01')
    expect(taskCompletedDay(task('before', created, november))).toBe('2026-11-30')
  })
  it('separates created cohorts from actual closures, including tasks from earlier years', () => {
    const old = task('old', created, december)
    const open = task('open', december)
    open.dueDate = '2026-12-15'
    expect(taskHistoryRows([old, open], '2026-12', 'completed', 'all', '')).toEqual([old])
    expect(taskHistoryRows([old, open], '2026-12', 'created', 'all', '')).toEqual([open])
    expect(taskHistoryStats([old, open], '2026')).toEqual({
      created: 1,
      completed: 1,
      open: 1,
      due: 1,
      undated: 0,
    })
    expect(completedByMonth([old, open], '2026')).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1])
  })
  it('keeps undated legacy closures separate and excludes reopened tasks from closure totals', () => {
    const legacy = { ...task('legacy', created), done: true }
    const reopened = { ...task('reopened', created, december), done: false }
    expect(taskHistoryRows([legacy, reopened], '2026', 'completed', 'all', '')).toEqual([])
    expect(taskHistoryRows([legacy, reopened], '2026', 'undated', 'all', '')).toEqual([legacy])
    expect(taskHistoryStats([legacy, reopened], '2026').undated).toBe(1)
    expect(taskHistoryStats([legacy, reopened], '2026').completed).toBe(0)
  })
  it('combines status, text search and date filters', () => {
    const done = task('Research', december, december)
    done.description = 'อ่านรายละเอียด'
    const open = task('Plan', december)
    open.area = 'การเรียนรู้'
    expect(taskHistoryRows([done, open], '2026-12', 'created', 'done', 'research')).toEqual([done])
    expect(taskHistoryRows([done, open], '2026-12', 'created', 'open', 'การเรียนรู้')).toEqual([open])
    expect(taskHistoryRows([done, open], '2026-12', 'created', 'all', 'รายละเอียด')).toEqual([done])
    expect(taskHistoryRows([done, open], '2026-11', 'created', 'all', '')).toEqual([])
  })
})
