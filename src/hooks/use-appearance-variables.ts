import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import type { LifeData } from '../lib/model'
import { getPhoto } from '../lib/photos'
import { usePhotoScope } from './use-photo-scope'
type Preferences = LifeData['preferences']

/** Resolve scoped photo URLs into CSS variables; discard stale mappings and revoke URLs on cleanup. */
export function useAppearanceVariables(preferences: Preferences): CSSProperties {
  const scope = usePhotoScope()
  const [resolved, setResolved] = useState<{
    scope: string
    signature: string
    photos: Record<string, string>
  } | null>(null)
  const signature = JSON.stringify(preferences.backgroundImages)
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
      if (active)
        setResolved({
          scope,
          signature,
          photos: Object.fromEntries(rows.filter((row) => row !== null)),
        })
    })
    return () => {
      active = false
      urls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [signature, scope])
  const photos =
    resolved?.scope === scope && resolved.signature === signature ? resolved.photos : {}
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
