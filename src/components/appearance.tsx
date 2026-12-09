import type { SavePreferences } from '../lib/preference-revisions'
import type { LifeData } from '../lib/model'
import { imageFrame } from '../lib/appearance'
import { frameStyle } from '../lib/image-frame'
import { BackgroundCustomizer } from './image-editor'
import { StoredPhoto } from './photo'
type Preferences = LifeData['preferences']

/** Render custom or bundled artwork using the same focal-frame rules as the crop editor. */
export function BackgroundPicture({
  preferences,
  slot,
  fallback,
  className,
}: {
  preferences: Preferences
  slot: string
  fallback: string
  className: string
}) {
  const customFrame =
    preferences.backgroundFrames[slot] || preferences.backgroundPositions[slot] !== undefined
  const style = customFrame ? frameStyle(imageFrame(preferences, slot)) : undefined
  const id = preferences.backgroundImages[slot]
  return id ? (
    <StoredPhoto id={id} alt="" className={className} style={style} decorative />
  ) : (
    <img
      className={className}
      src={fallback}
      style={style}
      alt=""
      aria-hidden="true"
      loading="lazy"
      decoding="async"
    />
  )
}

/** Expose the image gallery and crop editor inside settings. */
export function AppearanceSettings({
  preferences,
  onSave,
}: {
  preferences: Preferences
  onSave: SavePreferences
}) {
  return <BackgroundCustomizer preferences={preferences} onSave={onSave} />
}
