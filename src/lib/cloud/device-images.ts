import { z } from 'zod'
import { preferencesSchema } from '../model'
import type { LifeData } from '../model'
import { equal, mergeValue } from './records'

const imagePreferencesSchema = preferencesSchema.pick({
  profilePhotoId: true,
  profilePhotoPosition: true,
  profilePhotoZoom: true,
  backgroundOpacity: true,
  backgroundImages: true,
  backgroundPositions: true,
  backgroundFrames: true,
})
const defaultPreferences = imagePreferencesSchema.parse({})
const deviceImagesSchema = z.object({
  preferences: imagePreferencesSchema,
  meals: z.record(z.string().startsWith('meal:'), z.string().min(1).max(100)),
})
type DeviceImages = z.infer<typeof deviceImagesSchema>
type ImagePreferences = DeviceImages['preferences']

/** Capture uploaded image references and their framing, excluding shared names, themes and text. */
export function captureDeviceImages(data: LifeData): DeviceImages {
  return deviceImagesSchema.parse({
    preferences: imagePreferencesSchema.parse(data.preferences),
    meals: Object.fromEntries(
      data.meals.filter((meal) => meal.photoId).map((meal) => [`meal:${meal.id}`, meal.photoId]),
    ),
  })
}

/** Project an application snapshot into text-only Cloud records; image framing stays device-local too. */
export function withoutDeviceImages(data: LifeData): LifeData {
  return {
    ...data,
    preferences: { ...data.preferences, ...defaultPreferences },
    meals: data.meals.map((meal) => ({ ...meal, photoId: '' })),
  }
}

/** Overlay this device's photos onto shared records without reviving missing meals or replacing text. */
export function withDeviceImages(data: LifeData, images: DeviceImages): LifeData {
  return {
    ...data,
    preferences: { ...data.preferences, ...images.preferences },
    meals: data.meals.map((meal) => ({ ...meal, photoId: images.meals[`meal:${meal.id}`] || '' })),
  }
}

function mergeOwned<T>(before: T, after: T, latest: T): T {
  if (equal(before, after)) return latest
  if (!equal(latest, before) && !equal(latest, after))
    throw new Error('รูปของเครื่องนี้มีฉบับใหม่ในอีกหน้าต่าง กรุณาเปิดฉบับล่าสุดก่อนบันทึก')
  return after
}
function profile(preferences: ImagePreferences) {
  return {
    profilePhotoId: preferences.profilePhotoId,
    profilePhotoPosition: preferences.profilePhotoPosition,
    profilePhotoZoom: preferences.profilePhotoZoom,
  }
}
function slot(preferences: ImagePreferences, key: string) {
  return {
    image: preferences.backgroundImages[key] ?? null,
    position: preferences.backgroundPositions[key] ?? null,
    frame: preferences.backgroundFrames[key] ?? null,
  }
}
function mergeImages(
  before: DeviceImages,
  after: DeviceImages,
  latest: DeviceImages,
): DeviceImages {
  const preferences = {
    ...latest.preferences,
    ...mergeOwned(
      profile(before.preferences),
      profile(after.preferences),
      profile(latest.preferences),
    ),
    backgroundOpacity: mergeOwned(
      before.preferences.backgroundOpacity,
      after.preferences.backgroundOpacity,
      latest.preferences.backgroundOpacity,
    ),
    backgroundImages: { ...latest.preferences.backgroundImages },
    backgroundPositions: { ...latest.preferences.backgroundPositions },
    backgroundFrames: { ...latest.preferences.backgroundFrames },
  }
  const slots = new Set([
    ...Object.keys(before.preferences.backgroundImages),
    ...Object.keys(after.preferences.backgroundImages),
    ...Object.keys(before.preferences.backgroundPositions),
    ...Object.keys(after.preferences.backgroundPositions),
    ...Object.keys(before.preferences.backgroundFrames),
    ...Object.keys(after.preferences.backgroundFrames),
  ])
  for (const key of slots) {
    const next = mergeOwned(
      slot(before.preferences, key),
      slot(after.preferences, key),
      slot(latest.preferences, key),
    )
    if (next.image === null) delete preferences.backgroundImages[key]
    else preferences.backgroundImages[key] = next.image
    if (next.position === null) delete preferences.backgroundPositions[key]
    else preferences.backgroundPositions[key] = next.position
    if (next.frame === null) delete preferences.backgroundFrames[key]
    else preferences.backgroundFrames[key] = next.frame
  }
  const meals = mergeValue(before.meals, after.meals, latest.meals)
  if (meals.conflict) throw new Error('รูปอาหารของเครื่องนี้มีฉบับใหม่ กรุณาเปิดรายการล่าสุดก่อนบันทึก')
  return deviceImagesSchema.parse({ preferences, meals: meals.value })
}

/** Persist private image choices in the device's trusted or session-only namespace.
 * Cloud snapshots remain independent, while same-device tabs merge unrelated image slots. */
export class DeviceImageStore {
  readonly key: string
  private readonly storage: Storage
  private readonly seed: DeviceImages
  constructor(storage: Storage, scope: string, seed: DeviceImages) {
    this.key = `life-os:device-images:v1:${scope}`
    this.storage = storage
    this.seed = seed
  }
  /** Read validated image metadata without replacing unreadable source data. */
  read(): DeviceImages {
    const raw = this.storage.getItem(this.key)
    return deviceImagesSchema.parse(raw === null ? this.seed : JSON.parse(raw))
  }
  /** Persist local image changes before accepting shared changes, rolling back a failed outbox write.
   * A newer write from another tab is never overwritten by rollback. */
  commit(before: LifeData, after: LifeData, acceptShared: () => void): void {
    const previous = this.storage.getItem(this.key)
    const latest = deviceImagesSchema.parse(previous === null ? this.seed : JSON.parse(previous))
    const next = mergeImages(captureDeviceImages(before), captureDeviceImages(after), latest)
    if (equal(latest, next)) {
      acceptShared()
      return
    }
    const written = JSON.stringify(next)
    this.storage.setItem(this.key, written)
    try {
      acceptShared()
    } catch (error) {
      try {
        if (this.storage.getItem(this.key) === written) {
          if (previous === null) this.storage.removeItem(this.key)
          else this.storage.setItem(this.key, previous)
        }
      } catch {
        // Preserve the original failure; a subsequent save can retry the durable local image choice.
      }
      throw error
    }
  }
}
