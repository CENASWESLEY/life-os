import { z } from 'zod'
import { dataSchema, emptyData } from '../model'
import type { LifeData } from '../model'

export const kinds = [
  'tasks',
  'events',
  'goals',
  'notes',
  'workouts',
  'meals',
  'journal',
  'annualReviews',
  'preferences',
  'review',
] as const
export type Kind = (typeof kinds)[number]
export type Value = Record<string, unknown>
export const recordSchema = z.object({
  kind: z.enum(kinds),
  id: z.string().min(1).max(100),
  value: z.record(z.string(), z.unknown()).nullable(),
  revision: z.number().int().positive(),
})
export type CloudRecord = z.infer<typeof recordSchema>
export type Records = Map<string, CloudRecord>
export const pendingSchema = z.object({
  operationId: z.string(),
  key: z.string(),
  kind: z.enum(kinds),
  id: z.string(),
  base: z.record(z.string(), z.unknown()).nullable(),
  value: z.record(z.string(), z.unknown()).nullable(),
  queuedAt: z.number(),
})
export type Pending = z.infer<typeof pendingSchema>
export type Conflict = { key: string; local: Pending; remote: CloudRecord | null }
export const recordKey = (kind: Kind, id: string) => `${kind}.${encodeURIComponent(id)}`
/** Compare record values structurally without depending on object-key insertion order. */
export function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  if (Array.isArray(a) || Array.isArray(b))
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((value, i) => equal(value, b[i]))
    )
  const left = a as Value,
    right = b as Value
  const keys = Object.keys(left)
  return (
    keys.length === Object.keys(right).length &&
    keys.every((key) => key in right && equal(left[key], right[key]))
  )
}

/** Encode application collections and singleton preferences/review into independently versioned Cloud records. */
export function encode(data: LifeData): Records {
  const records: Records = new Map()
  for (const kind of kinds) {
    const values =
      kind === 'preferences' || kind === 'review'
        ? [{ id: kind, value: data[kind] }]
        : data[kind].map((value) => ({ id: value.id, value }))
    for (const { id, value } of values)
      records.set(recordKey(kind, id), { kind, id, value: value as unknown as Value, revision: 1 })
  }
  return records
}

/** Apply pending mutations to Cloud records and validate the resulting application snapshot. */
export function decode(records: Records, pending: Pending[] = []): LifeData {
  const visible = new Map(records)
  for (const operation of pending) visible.set(operation.key, { ...operation, revision: 1 })
  const data = emptyData()
  for (const record of visible.values()) {
    if (!record.value) continue
    if (record.kind === 'preferences' || record.kind === 'review') {
      Object.assign(data[record.kind], record.value)
    } else (data[record.kind] as unknown as Value[]).push(record.value)
  }
  // A multi-batch import/deletion can briefly leave a linked goal absent.
  // This only adapts the rendered view; it never rewrites the remote record.
  const goalIds = new Set(data.goals.map((goal) => goal.id))
  data.tasks = data.tasks.map((task) =>
    task.goalId && !goalIds.has(task.goalId) ? { ...task, goalId: '' } : task,
  )
  data.notes = data.notes.map((note) =>
    note.goalId && !goalIds.has(note.goalId) ? { ...note, goalId: '' } : note,
  )
  return dataSchema.parse(data)
}

/** Three-way, field-level merge. A colliding edit/deletion needs a user choice. */
export function mergeValue(
  base: Value | null,
  local: Value | null,
  remote: Value | null,
): { value: Value | null; conflict: boolean } {
  if (equal(local, remote)) return { value: remote, conflict: false }
  if (equal(remote, base)) return { value: local, conflict: false }
  if (equal(local, base)) return { value: remote, conflict: false }
  if (!base || !local || !remote) return { value: local, conflict: true }
  const value = { ...remote }
  for (const key of new Set([...Object.keys(base), ...Object.keys(local)])) {
    if (equal(local[key], base[key])) continue
    if (key === 'updatedAt' && typeof local[key] === 'string' && typeof remote[key] === 'string') {
      value[key] =
        Date.parse(local[key] as string) >= Date.parse(remote[key] as string)
          ? local[key]
          : remote[key]
      continue
    }
    if (!equal(remote[key], base[key]) && !equal(remote[key], local[key]))
      return { value: local, conflict: true }
    if (key in local) value[key] = local[key]
    else delete value[key]
  }
  return { value, conflict: false }
}

/** Describe record mutations between two validated application snapshots. */
export function changes(
  before: LifeData,
  after: LifeData,
): Array<{ key: string; kind: Kind; id: string; base: Value | null; value: Value | null }> {
  const previous = encode(before),
    next = encode(after)
  return [...new Set([...previous.keys(), ...next.keys()])].flatMap((key) => {
    const old = previous.get(key),
      current = next.get(key)
    const base = old?.value ?? null,
      value = current?.value ?? null
    return equal(base, value)
      ? []
      : [{ key, kind: (current || old)!.kind, id: (current || old)!.id, base, value }]
  })
}

/** Import missing local IDs while retaining existing Cloud versions of duplicate IDs. */
export function mergeMissing(local: LifeData, remote: LifeData): LifeData {
  const merged = structuredClone(remote)
  for (const kind of kinds) {
    if (kind === 'preferences' || kind === 'review') continue
    const ids = new Set(remote[kind].map((record) => record.id))
    ;(merged[kind] as unknown as Value[]).push(
      ...(local[kind].filter((record) => !ids.has(record.id)) as unknown as Value[]),
    )
  }
  if (!kinds.some((kind) => kind !== 'preferences' && kind !== 'review' && remote[kind].length)) {
    merged.preferences = local.preferences
    merged.review = local.review
  }
  return dataSchema.parse(merged)
}
