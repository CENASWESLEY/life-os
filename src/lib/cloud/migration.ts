import { preferencePhotoIds } from '../appearance'
import type { LifeData } from '../model'
import { changes } from './records'

/** Prepare an explicit local-to-Cloud migration without changing the local snapshot.
 * Text-only workspaces omit uploaded image references; their blobs remain in the original device.
 * The omitted count represents unique uploaded photos, not decorative app artwork. */
export function prepareCloudMigration(data: LifeData, photosEnabled: boolean) {
  if (photosEnabled) return { data, omittedPhotos: 0 }
  const photos = new Set([
    ...preferencePhotoIds(data.preferences),
    ...data.meals.map((meal) => meal.photoId).filter(Boolean),
  ])
  return {
    data: {
      ...data,
      preferences: { ...data.preferences, profilePhotoId: '', backgroundImages: {} },
      meals: data.meals.map((meal) => ({ ...meal, photoId: '' })),
    },
    omittedPhotos: photos.size,
  }
}

/** Reject photo-bearing mutations before they enter an outbox without a Storage backend.
 * Existing unrelated records do not prevent ordinary text edits.
 * @throws When a changed meal or preference record references an uploaded photo. */
export function assertCloudPhotoSupport(before: LifeData, after: LifeData, photosEnabled: boolean) {
  if (photosEnabled) return
  for (const change of changes(before, after)) {
    if (
      (change.kind === 'preferences' && preferencePhotoIds(change.value || {}).length > 0) ||
      (change.kind === 'meals' && change.value?.photoId)
    ) {
      throw new Error(
        'Cloud นี้ซิงก์เฉพาะข้อความ ยังไม่เปิดซิงก์รูป กรุณานำรูปออกจากรายการก่อนบันทึก รูปเดิมในเครื่องและไฟล์สำรองยังเก็บไว้',
      )
    }
  }
}
