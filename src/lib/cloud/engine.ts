import { z } from 'zod'
import { preferencePhotoIds } from '../appearance'
import { changes, decode, pendingSchema, recordSchema } from './records'
import type { Conflict, Pending, Records } from './records'
import type { LifeData } from '../model'
import { dataSchema } from '../model'
import type { CloudBackend } from './firebase-client'

export class CloudPersistence {
  readonly prefix: string
  readonly storage: Storage
  constructor(storage: Storage, scope: string) {
    this.storage = storage
    this.prefix = `life-os:cloud:v1:${scope}:`
  }
  readCache(): Records | null {
    const raw = this.storage.getItem(this.prefix + 'cache')
    return raw ? new Map(z.array(z.tuple([z.string(), recordSchema])).parse(JSON.parse(raw))) : null
  }
  saveCache(records: Records) {
    this.storage.setItem(this.prefix + 'cache', JSON.stringify([...records]))
  }
  readQueue(): Pending[] {
    const entries: Pending[] = []
    for (let i = 0; i < this.storage.length; i++) {
      const key = this.storage.key(i)
      if (key?.startsWith(this.prefix + 'pending:'))
        entries.push(pendingSchema.parse(JSON.parse(this.storage.getItem(key)!)))
    }
    return entries.sort(
      (a, b) => a.queuedAt - b.queuedAt || a.operationId.localeCompare(b.operationId),
    )
  }
  put(operation: Pending) {
    this.storage.setItem(
      this.prefix + 'pending:' + operation.operationId,
      JSON.stringify(operation),
    )
  }
  remove(id: string) {
    this.storage.removeItem(this.prefix + 'pending:' + id)
  }
}

export type EngineState = {
  ready: boolean
  serverReady: boolean
  pending: number
  syncing: boolean
  error: string
  conflicts: Conflict[]
}
export type EngineOptions = {
  backend: CloudBackend
  persistence: CloudPersistence
  readPhoto: (id: string) => Promise<Blob | null>
  onData: (data: LifeData) => void
  onState: (state: EngineState) => void
  online: () => boolean
}

/** Translate backend failures into actionable UI messages without dropping pending writes. */
export function cloudError(error: unknown): string {
  const code = (error as { code?: string })?.code || ''
  if (code === 'auth/operation-not-allowed') return 'ยังไม่ได้เปิด Anonymous Authentication ใน Firebase'
  if (/permission-denied|unauthorized/.test(code))
    return 'เครื่องนี้ยังไม่ได้รับอนุญาตให้เข้าถึง Cloud คัดลอกรหัสอุปกรณ์ในหน้าตั้งค่าเพื่อใช้ตอนอนุญาตเครื่อง'
  if (/unauthenticated|user-token-expired/.test(code)) return 'กรุณาเชื่อมต่อเครื่องนี้กับ Cloud อีกครั้ง'
  if (/quota-exceeded|resource-exhausted/.test(code))
    return 'พื้นที่หรือโควต้า Firebase ไม่พอ ข้อมูลที่รอส่งยังอยู่ในเครื่องนี้'
  if (/unavailable|network-request-failed|retry-limit/.test(code))
    return 'เชื่อมต่อ Cloud ไม่สำเร็จ ข้อมูลยังรอส่งอยู่ ลองอีกครั้งเมื่อออนไลน์'
  return error instanceof Error ? error.message : 'ซิงก์ไม่สำเร็จ การเปลี่ยนแปลงที่รอส่งยังอยู่ในเครื่องนี้'
}

/** Coordinate scoped snapshots, immutable outbox operations, photo-first uploads and explicit conflict resolution. */
export class SyncEngine {
  private records: Records = new Map()
  private pending = new Map<string, Pending>()
  private conflicts = new Map<string, Conflict>()
  private ready = false
  private serverReady = false
  private active = true
  private syncing = false
  private error = ''
  private unsubscribe?: () => void
  private timer?: ReturnType<typeof setTimeout>
  private readonly options: EngineOptions
  constructor(options: EngineOptions) {
    this.options = options
  }

  /** Restore cached state and begin the single backend subscription. */
  start() {
    try {
      const cached = this.options.persistence.readCache()
      if (cached) {
        this.records = cached
        this.ready = true
      }
      this.reloadQueue()
      if (this.ready) this.emitData()
      this.unsubscribe = this.options.backend.subscribe(
        (records, fromCache) => {
          if (!this.active) return
          try {
            // An empty cache is not evidence that the account's Cloud is empty.
            if (fromCache && !this.ready) return
            this.records = records
            this.ready = true
            this.serverReady = !fromCache
            this.options.persistence.saveCache(records)
            this.reloadQueue()
            this.error = ''
            this.emitData()
            this.emitState()
            this.schedule()
          } catch (error) {
            this.fail(error)
          }
        },
        (error) => this.fail(error),
      )
      this.emitState()
    } catch (error) {
      this.fail(error)
    }
  }
  /** Stop subscriptions and scheduled work without deleting persisted pending operations. */
  stop() {
    this.active = false
    clearTimeout(this.timer)
    this.unsubscribe?.()
  }
  get state(): EngineState {
    return {
      ready: this.ready,
      serverReady: this.serverReady,
      pending: this.pending.size,
      syncing: this.syncing,
      error: this.error,
      conflicts: [...this.conflicts.values()],
    }
  }
  get data() {
    return decode(this.records, [...this.pending.values()])
  }
  private reloadQueue() {
    this.pending = new Map(
      this.options.persistence.readQueue().map((operation) => [operation.operationId, operation]),
    )
    for (const id of this.conflicts.keys()) if (!this.pending.has(id)) this.conflicts.delete(id)
  }
  /** Reload immutable queued operations added by other tabs and schedule another sync attempt. */
  refresh() {
    try {
      this.reloadQueue()
      if (this.ready) this.emitData()
      this.emitState()
      this.schedule()
    } catch (error) {
      this.fail(error)
    }
  }
  /** Persist validated local mutations before exposing them as accepted changes. */
  stage(before: LifeData, after: LifeData) {
    dataSchema.parse(after)
    if (!this.ready) throw new Error('กำลังเปิดข้อมูล Cloud กรุณารอสักครู่')
    this.reloadQueue()
    let queuedAt = Math.max(
      Date.now(),
      ...[...this.pending.values()].map((operation) => operation.queuedAt),
    )
    const written: string[] = []
    try {
      // Write immutable operation keys, so different tabs cannot replace an outbox.
      for (const change of changes(before, after)) {
        const implicitDefault =
          (change.kind === 'preferences' || change.kind === 'review') &&
          !this.records.has(change.key) &&
          ![...this.pending.values()].some((operation) => operation.key === change.key)
        const operation: Pending = {
          ...change,
          base: implicitDefault ? null : change.base,
          operationId: crypto.randomUUID(),
          queuedAt: (queuedAt += 0.001),
        }
        this.options.persistence.put(operation)
        written.push(operation.operationId)
      }
    } catch (error) {
      // Nothing has reached Firestore yet; the prior outbox remains intact.
      for (const id of written) this.options.persistence.remove(id)
      throw error
    }
    this.error = ''
    this.refresh()
  }
  /** Apply an explicit conflict choice; callers must identify the pending operation, not a collection index. */
  async resolve(operationId: string, choice: 'remote' | 'local') {
    const conflict = this.conflicts.get(operationId)
    if (!conflict) return
    if (choice === 'local') {
      const replacement = {
        ...conflict.local,
        operationId: crypto.randomUUID(),
        base: conflict.remote?.value ?? null,
        queuedAt: conflict.local.queuedAt,
      }
      this.options.persistence.put(replacement)
    }
    this.options.persistence.remove(operationId)
    this.conflicts.delete(operationId)
    this.refresh()
  }
  /** Clear the current sync error and retry pending operations when connectivity permits. */
  retry() {
    clearTimeout(this.timer)
    this.unsubscribe?.()
    this.error = ''
    this.start()
  }
  private emitData() {
    if (this.active) this.options.onData(this.data)
  }
  private emitState() {
    if (this.active) this.options.onState(this.state)
  }
  private fail(error: unknown) {
    this.error = cloudError(error)
    this.emitState()
  }
  private schedule() {
    if (!this.active || !this.ready || this.syncing || this.error || !this.options.online()) return
    clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.flush(), 180)
  }
  /** Upload referenced photos before attempting record transactions; colliding records remain pending. */
  async flush() {
    if (!this.active || this.syncing || !this.options.online()) return
    this.reloadQueue()
    const keys = new Set<string>()
    const batch: Pending[] = []
    // Keep operations for one record ordered, including subsequent offline edits.
    for (const operation of this.pending.values()) {
      if (keys.has(operation.key)) continue
      keys.add(operation.key)
      if (!this.conflicts.has(operation.operationId)) batch.push(operation)
      if (batch.length === 30) break
    }
    if (!batch.length) {
      this.emitState()
      return
    }
    this.syncing = true
    this.emitState()
    try {
      for (const operation of batch) {
        const photoIds =
          operation.kind === 'preferences'
            ? preferencePhotoIds(operation.value || {})
            : operation.kind === 'meals'
              ? operation.value?.photoId
                ? [String(operation.value.photoId)]
                : []
              : []
        for (const id of photoIds) {
          await this.options.backend.ensurePhoto(id, () => this.options.readPhoto(id))
        }
      }
      if (!this.active) return
      const results = await this.options.backend.commit(batch)
      if (!this.active) return
      this.reloadQueue()
      for (const result of results) {
        const id = result.operation.operationId
        if (!this.pending.has(id)) continue
        const knownRevision = this.records.get(result.operation.key)?.revision ?? 0
        if (result.record && result.record.revision >= knownRevision)
          this.records.set(result.operation.key, result.record)
        else if (!result.record && !knownRevision) this.records.delete(result.operation.key)
        if (result.conflict) {
          this.conflicts.set(id, {
            key: result.operation.key,
            local: result.operation,
            remote: result.record,
          })
        } else {
          this.options.persistence.remove(id)
          this.pending.delete(id)
          this.conflicts.delete(id)
        }
      }
      this.options.persistence.saveCache(this.records)
      this.error = ''
      this.emitData()
    } catch (error) {
      this.fail(error)
    } finally {
      this.syncing = false
      this.emitState()
      this.schedule()
    }
  }
}
