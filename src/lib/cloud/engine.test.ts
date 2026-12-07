import { describe, expect, it, vi } from 'vitest'
import { emptyData, newTask } from '../model'
import { heroSlots } from '../appearance'
import { CloudPersistence, SyncEngine } from './engine'
import { encode } from './records'
import type { Pending, Records } from './records'
import type { CloudBackend } from './firebase-client'

class MemoryStorage implements Storage {
  values = new Map<string, string>()
  get length() {
    return this.values.size
  }
  key(index: number) {
    return [...this.values.keys()][index] || null
  }
  getItem(key: string) {
    return this.values.get(key) ?? null
  }
  setItem(key: string, value: string) {
    this.values.set(key, value)
  }
  removeItem(key: string) {
    this.values.delete(key)
  }
  clear() {
    this.values.clear()
  }
}
function setup(storage: Storage, scope = 'project:user') {
  let receive: ((records: Records, cached: boolean) => void) | undefined
  const backend: CloudBackend = {
    subscribe: vi.fn((callback) => {
      receive = callback
      return () => {}
    }),
    commit: vi.fn(async (operations: Pending[]) =>
      operations.map((operation) => ({
        operation,
        conflict: false,
        record: { kind: operation.kind, id: operation.id, value: operation.value, revision: 1 },
      })),
    ),
    ensurePhoto: vi.fn(async () => {}),
    downloadPhoto: vi.fn(async () => null),
  }
  const options = {
    backend,
    persistence: new CloudPersistence(storage, scope),
    readPhoto: vi.fn(async () => null),
    onData: vi.fn(),
    onState: vi.fn(),
    online: () => false,
  }
  const engine = new SyncEngine(options)
  engine.start()
  return {
    engine,
    backend,
    options,
    receive: (records: Records, cached = false) => receive!(records, cached),
  }
}
describe('persistent cloud outbox', () => {
  it('uploads profile and all custom background images before preferences, retaining edits if an upload fails', async () => {
    const session = setup(new MemoryStorage())
    const before = emptyData(),
      after = emptyData()
    after.preferences.profilePhotoId = 'new-profile'
    after.preferences.backgroundImages = {
      'overview-food': 'food-art',
      'page-overview': 'page-art',
    }
    heroSlots.forEach((slot, index) => {
      after.preferences.backgroundImages[slot] = `slide-${index}`
      after.preferences.backgroundFrames[slot] = { x: 30, y: 70, zoom: 1.5 }
    })
    after.preferences.profileName = 'Custom name'
    session.receive(encode(before))
    session.engine.stage(before, after)
    session.options.online = () => true
    session.backend.ensurePhoto = vi.fn(async () => {
      throw new Error('Storage unavailable')
    })
    await session.engine.flush()
    expect(session.backend.commit).not.toHaveBeenCalled()
    expect(session.engine.state.pending).toBe(1)
    session.backend.ensurePhoto = vi.fn(async () => {})
    await session.engine.flush()
    expect(session.backend.ensurePhoto).toHaveBeenCalledWith('new-profile', expect.any(Function))
    expect(session.backend.ensurePhoto).toHaveBeenCalledWith('food-art', expect.any(Function))
    expect(session.backend.ensurePhoto).toHaveBeenCalledWith('page-art', expect.any(Function))
    heroSlots.forEach((_, index) =>
      expect(session.backend.ensurePhoto).toHaveBeenCalledWith(
        `slide-${index}`,
        expect.any(Function),
      ),
    )
    expect(session.backend.commit).toHaveBeenCalledOnce()
    session.engine.stop()
  })
  it('retains a conflicting edit until the user selects the cloud version', async () => {
    const session = setup(new MemoryStorage())
    const before = emptyData(),
      task = { ...newTask(), title: 'เดิม' }
    before.tasks = [task]
    session.receive(encode(before))
    session.engine.stage(before, { ...before, tasks: [{ ...task, title: 'เครื่องนี้' }] })
    session.options.online = () => true
    session.backend.commit = async (operations) =>
      operations.map((operation) => ({
        operation,
        conflict: true,
        record: {
          kind: operation.kind,
          id: operation.id,
          value: { ...task, title: 'อีกเครื่อง' },
          revision: 2,
        },
      }))
    await session.engine.flush()
    expect(session.engine.state.conflicts).toHaveLength(1)
    expect(session.engine.data.tasks[0].title).toBe('เครื่องนี้')
    await session.engine.resolve(session.engine.state.conflicts[0].local.operationId, 'remote')
    expect(session.engine.state.pending).toBe(0)
    expect(session.engine.data.tasks[0].title).toBe('อีกเครื่อง')
    session.engine.stop()
  })
  it('keeps causal edits ordered even when the clock has not advanced', () => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(1000)
    const session = setup(new MemoryStorage())
    try {
      const before = emptyData(),
        after = emptyData()
      after.tasks = [{ ...newTask(), title: 'สร้าง' }]
      session.receive(encode(before))
      session.engine.stage(before, after)
      const edited = structuredClone(after)
      edited.tasks[0].title = 'แก้ต่อทันที'
      session.engine.stage(after, edited)
      const queue = session.options.persistence.readQueue()
      expect(queue[0].value?.title).toBe('สร้าง')
      expect(queue[1].value?.title).toBe('แก้ต่อทันที')
      expect(queue[1].queuedAt).toBeGreaterThan(queue[0].queuedAt)
    } finally {
      clock.mockRestore()
      session.engine.stop()
    }
  })
  it('waits for a server baseline and never treats an empty offline cache as an empty cloud', () => {
    const { engine, receive } = setup(new MemoryStorage())
    receive(new Map(), true)
    expect(engine.state.ready).toBe(false)
    expect(() => engine.stage(emptyData(), emptyData())).toThrow()
    receive(encode(emptyData()))
    expect(engine.state.serverReady).toBe(true)
    engine.stop()
  })
  it('restores offline edits after reload and keeps another account isolated', () => {
    const storage = new MemoryStorage(),
      first = setup(storage)
    const before = emptyData(),
      after = emptyData()
    after.tasks = [{ ...newTask(), title: 'จดตอนออฟไลน์' }]
    first.receive(encode(before))
    first.engine.stage(before, after)
    first.engine.stop()
    const restored = setup(storage),
      stranger = setup(storage, 'project:other-user')
    expect(restored.engine.data.tasks[0].title).toBe('จดตอนออฟไลน์')
    expect(restored.engine.state.pending).toBe(1)
    expect(stranger.engine.state.pending).toBe(0)
    restored.engine.stop()
    stranger.engine.stop()
  })
  it('preserves immutable operations from simultaneous tabs', () => {
    const storage = new MemoryStorage(),
      a = setup(storage),
      b = setup(storage)
    const before = emptyData()
    a.receive(encode(before))
    b.receive(encode(before))
    a.engine.stage(before, { ...before, tasks: [{ ...newTask(), title: 'แท็บ A' }] })
    b.engine.stage(before, { ...before, tasks: [{ ...newTask(), title: 'แท็บ B' }] })
    a.engine.refresh()
    expect(a.engine.state.pending).toBe(2)
    expect(a.engine.data.tasks).toHaveLength(2)
    a.engine.stop()
    b.engine.stop()
  })
  it('retains an outbox if browser persistence fails', () => {
    const storage = new MemoryStorage(),
      session = setup(storage)
    const before = emptyData(),
      after = { ...before, tasks: [{ ...newTask(), title: 'ไม่ควรหาย' }] }
    session.receive(encode(before))
    vi.spyOn(storage, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    expect(() => session.engine.stage(before, after)).toThrow('quota')
    expect(session.engine.data.tasks).toHaveLength(0)
    session.engine.stop()
  })
  it('creates a first preferences document from implicit defaults without a deletion conflict', () => {
    const session = setup(new MemoryStorage())
    session.receive(new Map())
    const before = emptyData(),
      after = emptyData()
    after.preferences.theme = 'gold'
    session.engine.stage(before, after)
    expect(session.options.persistence.readQueue()[0].base).toBeNull()
    session.engine.stop()
  })
})
