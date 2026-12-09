import type { LifeData } from './model'

type Preferences = LifeData['preferences']

/** Expected edit ownership, rechecked against the app's current snapshot before persistence. */
export type PreferenceEditGuard =
  { kind: 'profile'; revision: string } | { kind: 'backgrounds'; revisions: Record<string, string> }

export type SavePreferences = (patch: Partial<Preferences>, guard?: PreferenceEditGuard) => boolean

/** Fingerprint the profile as a single edit unit, including the photo's crop coordinates. */
export function profileRevision(preferences: Preferences): string {
  return JSON.stringify([
    preferences.profileName,
    preferences.profilePhotoId,
    preferences.profilePhotoPosition,
    preferences.profilePhotoZoom,
  ])
}

/** Fingerprint one image slot; unrelated slots do not invalidate an open editor. */
export function backgroundRevision(preferences: Preferences, slot: string): string {
  const frame = preferences.backgroundFrames[slot]
  return JSON.stringify([
    preferences.backgroundImages[slot] ?? null,
    preferences.backgroundPositions[slot] ?? null,
    frame ? [frame.x, frame.y, frame.zoom] : null,
  ])
}

function mergeSlots<T>(
  current: Record<string, T>,
  patch: Record<string, T> | undefined,
  slots: string[],
) {
  if (!patch) return current
  const merged = { ...current }
  for (const slot of slots) {
    if (Object.hasOwn(patch, slot)) merged[slot] = patch[slot]
    else delete merged[slot]
  }
  return merged
}

/**
 * Recheck editor ownership at the mutation boundary and merge only the slots being edited.
 * @returns The next preferences, or null if a newer profile/slot would be overwritten.
 */
export function applyPreferenceEdit(
  current: Preferences,
  patch: Partial<Preferences>,
  guard?: PreferenceEditGuard,
): Preferences | null {
  if (!guard) return { ...current, ...patch }
  if (guard.kind === 'profile')
    return profileRevision(current) === guard.revision ? { ...current, ...patch } : null
  const slots = Object.keys(guard.revisions)
  if (slots.some((slot) => backgroundRevision(current, slot) !== guard.revisions[slot])) return null
  return {
    ...current,
    ...patch,
    backgroundImages: mergeSlots(current.backgroundImages, patch.backgroundImages, slots),
    backgroundPositions: mergeSlots(current.backgroundPositions, patch.backgroundPositions, slots),
    backgroundFrames: mergeSlots(current.backgroundFrames, patch.backgroundFrames, slots),
  }
}
