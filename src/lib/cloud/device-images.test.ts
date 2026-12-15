import { describe, expect, it, vi } from 'vitest'
import { emptyData } from '../model'
import {
  captureDeviceImages,
  DeviceImageStore,
  withDeviceImages,
  withoutDeviceImages,
} from './device-images'

class MemoryStorage implements Storage {
  values = new Map<string, string>()
  get length() {
    return this.values.size
  }
  key(index: number) {
    return [...this.values.keys()][index] ?? null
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
const seed = () => captureDeviceImages(emptyData())

describe('device-local images', () => {
  it('keeps photos, crop and opacity off Cloud while text edits remain shared', () => {
    const data = emptyData()
    data.preferences.profilePhotoId = 'portrait'
    data.preferences.profilePhotoPosition = 72
    data.preferences.profilePhotoZoom = 3
    data.preferences.backgroundImages = { 'overview-food': 'food' }
    data.preferences.backgroundFrames = { 'overview-food': { x: 20, y: 70, zoom: 2 } }
    data.preferences.backgroundOpacity = 0.9
    const text = withoutDeviceImages(data)
    expect(text.preferences.profilePhotoId).toBe('')
    expect(text.preferences.backgroundImages).toEqual({})
    expect(text.preferences.backgroundFrames).toEqual({})
    expect(text.preferences.profilePhotoPosition).toBe(25)
    const remote = {
      ...text,
      preferences: { ...text.preferences, profileName: 'Updated on phone', theme: 'gold' as const },
    }
    const visible = withDeviceImages(remote, captureDeviceImages(data))
    expect(visible.preferences).toMatchObject({
      profileName: 'Updated on phone',
      theme: 'gold',
      profilePhotoId: 'portrait',
      profilePhotoPosition: 72,
      backgroundOpacity: 0.9,
    })
    expect(visible.preferences.backgroundFrames).toEqual(data.preferences.backgroundFrames)
  })

  it('persists independent choices on two devices across shared snapshots and reloads', () => {
    const a = new MemoryStorage(),
      b = new MemoryStorage()
    const first = new DeviceImageStore(a, 'project:personal:device', seed())
    const second = new DeviceImageStore(b, 'project:personal:device', seed())
    const before = emptyData()
    const photo = (id: string) => ({
      ...before,
      preferences: { ...before.preferences, profilePhotoId: id },
    })
    first.commit(before, photo('desktop'), () => {})
    second.commit(before, photo('phone'), () => {})
    const restored = new DeviceImageStore(a, 'project:personal:device', seed())
    expect(withDeviceImages(before, restored.read()).preferences.profilePhotoId).toBe('desktop')
    expect(withDeviceImages(before, second.read()).preferences.profilePhotoId).toBe('phone')
  })

  it('merges edits to unrelated background slots but rejects stale changes to the same slot', () => {
    const storage = new MemoryStorage()
    const a = new DeviceImageStore(storage, 'scope', seed())
    const b = new DeviceImageStore(storage, 'scope', seed())
    const before = emptyData()
    const first = {
      ...before,
      preferences: { ...before.preferences, backgroundImages: { 'overview-food': 'first' } },
    }
    const second = {
      ...before,
      preferences: { ...before.preferences, backgroundImages: { 'overview-exercise': 'second' } },
    }
    a.commit(before, first, () => {})
    b.commit(before, second, () => {})
    expect(b.read().preferences.backgroundImages).toEqual({
      'overview-food': 'first',
      'overview-exercise': 'second',
    })
    const conflict = {
      ...first,
      preferences: { ...first.preferences, backgroundImages: { 'overview-food': 'replacement' } },
    }
    const accept = vi.fn()
    expect(() => b.commit(before, conflict, accept)).toThrow('ฉบับใหม่')
    expect(accept).not.toHaveBeenCalled()
  })

  it('rolls back a failed shared acceptance and keeps image edits retryable', () => {
    const storage = new MemoryStorage()
    const store = new DeviceImageStore(storage, 'scope', seed())
    const before = emptyData()
    const after = { ...before, preferences: { ...before.preferences, profilePhotoId: 'new' } }
    expect(() =>
      store.commit(before, after, () => {
        throw new Error('outbox quota')
      }),
    ).toThrow('outbox quota')
    expect(store.read().preferences.profilePhotoId).toBe('')
    store.commit(before, after, () => {})
    expect(store.read().preferences.profilePhotoId).toBe('new')
  })

  it('does not accept shared edits when the device image metadata cannot persist', () => {
    const storage = new MemoryStorage()
    const store = new DeviceImageStore(storage, 'scope', seed())
    const before = emptyData()
    const after = { ...before, preferences: { ...before.preferences, profilePhotoId: 'new' } }
    vi.spyOn(storage, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    const accept = vi.fn()
    expect(() => store.commit(before, after, accept)).toThrow('quota')
    expect(accept).not.toHaveBeenCalled()
    expect(store.read().preferences.profilePhotoId).toBe('')
  })

  it('does not replace malformed stored choices with defaults', () => {
    const storage = new MemoryStorage()
    const store = new DeviceImageStore(storage, 'scope', seed())
    storage.setItem(store.key, '{broken')
    expect(() => store.read()).toThrow()
    expect(storage.getItem(store.key)).toBe('{broken')
  })

  it('preserves a newer image write from another tab when shared acceptance fails', () => {
    const storage = new MemoryStorage()
    const store = new DeviceImageStore(storage, 'scope', seed())
    const before = emptyData()
    const after = { ...before, preferences: { ...before.preferences, profilePhotoId: 'mine' } }
    const newer = captureDeviceImages({
      ...before,
      preferences: { ...before.preferences, profilePhotoId: 'newer-tab' },
    })
    expect(() =>
      store.commit(before, after, () => {
        storage.setItem(store.key, JSON.stringify(newer))
        throw new Error('outbox quota')
      }),
    ).toThrow('outbox quota')
    expect(store.read().preferences.profilePhotoId).toBe('newer-tab')
  })
})
