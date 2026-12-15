import { describe, expect, it } from 'vitest'
import { dataSchema, emptyData, newTask } from '../model'
import { assertCloudPhotoSupport, prepareCloudMigration } from './migration'
import { mergeMissing } from './records'

function localSnapshot() {
  const data = emptyData()
  data.tasks = [{ ...newTask(), title: 'Plan on desktop' }]
  data.preferences.profileName = 'My workspace'
  data.preferences.profilePhotoId = 'portrait'
  data.preferences.backgroundImages = { 'overview-identity': 'portrait' }
  data.meals = [
    {
      id: 'meal-local',
      date: '2026-12-15',
      title: 'Lunch',
      mealType: 'lunch',
      time: '12:00',
      calories: null,
      photoId: 'meal-photo',
      notes: 'Keep this note',
      createdAt: '2026-12-15T05:00:00.000Z',
    },
  ]
  return data
}

describe('text-only Cloud migration', () => {
  it('migrates text without uploading or mutating the original photo-bearing snapshot', () => {
    const original = localSnapshot()
    const saved = structuredClone(original)
    const result = prepareCloudMigration(original, false)
    expect(result.omittedPhotos).toBe(2)
    expect(original).toEqual(saved)
    expect(result.data.preferences.profilePhotoId).toBe('')
    expect(result.data.preferences.backgroundImages).toEqual({})
    expect(result.data.preferences.profileName).toBe('My workspace')
    expect(result.data.meals[0]).toEqual({ ...original.meals[0], photoId: '' })
    expect(result.data.tasks).toEqual(original.tasks)
    expect(() => dataSchema.parse(result.data)).not.toThrow()
    expect(() => assertCloudPhotoSupport(emptyData(), result.data, false)).not.toThrow()
  })

  it('keeps uploaded photo references when Storage is configured', () => {
    const original = localSnapshot()
    expect(prepareCloudMigration(original, true)).toEqual({ data: original, omittedPhotos: 0 })
    expect(() => assertCloudPhotoSupport(emptyData(), original, true)).not.toThrow()
  })

  it('keeps duplicate Cloud records during a text-only migration', () => {
    const local = localSnapshot()
    const remote = emptyData()
    remote.tasks = [{ ...local.tasks[0], title: 'Already updated on phone' }]
    const merged = mergeMissing(prepareCloudMigration(local, false).data, remote)
    expect(merged.tasks[0].title).toBe('Already updated on phone')
    expect(merged.meals[0].notes).toBe('Keep this note')
    expect(merged.meals[0].photoId).toBe('')
  })

  it('rejects new photo-bearing writes before queuing while allowing unrelated edits and removals', () => {
    const before = emptyData()
    const photos = localSnapshot()
    expect(() => assertCloudPhotoSupport(before, photos, false)).toThrow('ซิงก์เฉพาะข้อความ')
    expect(() =>
      assertCloudPhotoSupport(before, { ...before, meals: photos.meals }, false),
    ).toThrow('ซิงก์เฉพาะข้อความ')
    const after = { ...photos, tasks: [{ ...photos.tasks[0], done: true }] }
    expect(() => assertCloudPhotoSupport(photos, after, false)).not.toThrow()
    expect(() =>
      assertCloudPhotoSupport(photos, prepareCloudMigration(photos, false).data, false),
    ).not.toThrow()
  })
})
