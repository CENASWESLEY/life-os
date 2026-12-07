import { describe, expect, it } from 'vitest'
import { dataSchema, emptyData } from './model'
import { heroSlots, preferencePhotoIds } from './appearance'
import { photoIds, readBackup } from './photos'
import { decode, encode } from './cloud/records'

describe('personal atmosphere compatibility and image references', () => {
  it('opens old preferences with the requested defaults', () => {
    const data = dataSchema.parse({ ...emptyData(), preferences: { theme: 'gold' } })
    expect(data.preferences.backgroundOpacity).toBe(0.75)
    expect(data.preferences.wallpaperMode).toBe('ambient')
    expect(data.preferences.backgroundImages).toEqual({})
    expect(data.preferences.backgroundFrames).toEqual({})
  })
  it('requires all custom images in portable backups and round trips cloud preferences', () => {
    const data = emptyData()
    data.preferences.profilePhotoId = 'shared'
    data.preferences.backgroundImages = { 'overview-food': 'shared', 'page-overview': 'palace' }
    data.preferences.backgroundPositions = { 'page-overview': 70 }
    data.preferences.wallpaperMode = 'royal'
    expect(preferencePhotoIds(data.preferences)).toEqual(['shared', 'palace'])
    expect(photoIds(data)).toEqual(['shared', 'palace'])
    expect(() =>
      readBackup(
        JSON.stringify({ ...data, photos: [{ id: 'shared', data: 'data:image/png;base64,AAAA' }] }),
      ),
    ).toThrow('รูปไม่ครบ')
    const backup = {
      ...data,
      photos: ['shared', 'palace'].map((id) => ({ id, data: 'data:image/png;base64,AAAA' })),
    }
    expect(readBackup(JSON.stringify(backup)).data).toEqual(data)
    expect(decode(encode(data))).toEqual(data)
  })
  it('rejects unknown slots and invalid opacity or crop values', () => {
    for (const patch of [
      { backgroundOpacity: 1.1 },
      { backgroundPositions: { 'overview-food': -1 } },
      { backgroundImages: { invalid: 'image' } },
      { backgroundFrames: { 'overview-identity': { x: 101, y: 50, zoom: 1 } } },
      { backgroundFrames: { 'overview-identity': { x: 50, y: 50, zoom: 0.5 } } },
    ]) {
      const data = emptyData()
      expect(
        dataSchema.safeParse({ ...data, preferences: { ...data.preferences, ...patch } }).success,
      ).toBe(false)
    }
  })
  it('keeps all five slide references and independent framing in JSON and cloud records', () => {
    const data = emptyData()
    heroSlots.forEach((slot, index) => {
      data.preferences.backgroundImages[slot] = `slide-${index}`
      data.preferences.backgroundFrames[slot] = { x: index * 20, y: 70, zoom: 1 + index / 4 }
    })
    const photos = heroSlots.map((_, index) => ({
      id: `slide-${index}`,
      data: 'data:image/png;base64,AAAA',
    }))
    expect(preferencePhotoIds(data.preferences)).toEqual(photos.map((photo) => photo.id))
    expect(readBackup(JSON.stringify({ ...data, photos })).data).toEqual(data)
    expect(decode(encode(data))).toEqual(data)
    expect(() => readBackup(JSON.stringify({ ...data, photos: photos.slice(0, 4) }))).toThrow(
      'รูปไม่ครบ',
    )
  })
})
