import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import type { LifeData } from '../lib/model'
import { imageFrame } from '../lib/appearance'
import { getPhoto, photoScope } from '../lib/photos'
import { frameStyle } from '../lib/image-frame'
import { BackgroundCustomizer } from './image-editor'
import { StoredPhoto } from './photo'

type Preferences = LifeData['preferences']
export function useAppearanceVariables(preferences: Preferences): CSSProperties {
  const [scope, setScope] = useState(photoScope)
  const [photos, setPhotos] = useState<Record<string, string>>({})
  const signature = JSON.stringify(preferences.backgroundImages)
  useEffect(() => {
    const sync = () => setScope(photoScope())
    window.addEventListener('life-os-photo-scope', sync)
    return () => window.removeEventListener('life-os-photo-scope', sync)
  }, [])
  useEffect(() => {
    let active = true
    const urls: string[] = []
    const images = JSON.parse(signature) as Record<string, string>
    void Promise.all(
      Object.entries(images).map(async ([slot, id]) => {
        try {
          const blob = await getPhoto(id)
          if (!blob || !active) return null
          const url = URL.createObjectURL(blob)
          urls.push(url)
          return [slot, `url("${url}")`] as const
        } catch {
          return null
        }
      }),
    ).then((rows) => {
      if (active) setPhotos(Object.fromEntries(rows.filter((row) => row !== null)))
    })
    return () => {
      active = false
      urls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [signature, scope])
  return {
    '--background-opacity': preferences.backgroundOpacity,
    ...Object.fromEntries(
      Object.entries(photos).map(([slot, value]) => [`--custom-${slot}`, value]),
    ),
    ...Object.fromEntries(
      Object.entries(preferences.backgroundPositions).map(([slot, value]) => [
        `--position-${slot}`,
        `center ${value}%`,
      ]),
    ),
    ...Object.fromEntries(
      Object.entries(preferences.backgroundFrames).flatMap(([slot, frame]) => [
        [`--position-${slot}`, `${frame.x}% ${frame.y}%`],
        [`--zoom-${slot}`, frame.zoom],
        [`--origin-${slot}`, `${frame.x}% ${frame.y}%`],
      ]),
    ),
  } as CSSProperties
}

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

export function AppearanceSettings({
  preferences,
  onSave,
}: {
  preferences: Preferences
  onSave: (patch: Partial<Preferences>) => boolean
}) {
  return <BackgroundCustomizer preferences={preferences} onSave={onSave} />
}
