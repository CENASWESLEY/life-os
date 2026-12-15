import { preferencePhotoIds } from '../appearance'
import type { LifeData } from '../model'
import { withoutDeviceImages } from './device-images'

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
    data: withoutDeviceImages(data),
    omittedPhotos: photos.size,
  }
}
