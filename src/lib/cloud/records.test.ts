import { describe, expect, it } from 'vitest'
import { emptyData, newTask } from '../model'
import { changes, decode, encode, equal, mergeMissing, mergeValue } from './records'

describe('cloud record reconciliation', () => {
  it('compares Firestore maps independently of field order and treats arrays as atomic values', () => {
    expect(equal({ id: '1', title: 'a' }, { title: 'a', id: '1' })).toBe(true)
    expect(equal([30, 20], [20, 30])).toBe(false)
  })
  it('round trips existing records and identifies only changed entities', () => {
    const data = emptyData()
    data.tasks = [newTask()]
    data.tasks[0].title = 'งานแรก'
    expect(decode(encode(data))).toEqual(data)
    const next = structuredClone(data)
    next.tasks[0].title = 'งานใหม่'
    expect(changes(data, next)).toHaveLength(1)
    expect(changes(data, next)[0].kind).toBe('tasks')
  })
  it('merges edits to different fields while requiring a choice for a shared field', () => {
    const base = { title: 'เดิม', description: 'a' }
    expect(mergeValue(base, { ...base, title: 'มือถือ' }, { ...base, description: 'คอม' })).toEqual({
      value: { title: 'มือถือ', description: 'คอม' },
      conflict: false,
    })
    expect(mergeValue(base, { ...base, title: 'มือถือ' }, { ...base, title: 'คอม' }).conflict).toBe(
      true,
    )
  })
  it('does not silently revive a record deleted while another device edited it', () => {
    expect(mergeValue({ title: 'เก่า' }, { title: 'แก้ไข' }, null).conflict).toBe(true)
    expect(mergeValue({ title: 'เก่า' }, null, { title: 'แก้ไข' }).conflict).toBe(true)
  })
  it('does not mistake note update timestamps for a content collision', () => {
    const base = { title: 'เดิม', body: 'เดิม', updatedAt: '2026-12-01T00:00:00Z' }
    const result = mergeValue(
      base,
      { ...base, title: 'มือถือ', updatedAt: '2026-12-02T10:00:00Z' },
      { ...base, body: 'คอม', updatedAt: '2026-12-02T11:00:00Z' },
    )
    expect(result).toEqual({
      conflict: false,
      value: { title: 'มือถือ', body: 'คอม', updatedAt: '2026-12-02T11:00:00Z' },
    })
  })
  it('imports only missing IDs and keeps the cloud version of a duplicate', () => {
    const cloud = emptyData(),
      local = emptyData(),
      task = newTask()
    task.title = 'cloud'
    cloud.tasks = [task]
    local.tasks = [
      { ...task, title: 'local' },
      { ...task, id: 'new-id', title: 'เพิ่ม' },
    ]
    const merged = mergeMissing(local, cloud)
    expect(merged.tasks.map((task) => task.title)).toEqual(['cloud', 'เพิ่ม'])
    expect(cloud.tasks).toHaveLength(1)
  })
})
