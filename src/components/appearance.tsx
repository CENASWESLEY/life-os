import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Camera, RotateCcw, Save, Crown, Layers } from 'lucide-react'
import type { LifeData } from '../lib/model'
import { uid } from '../lib/model'
import { appearanceSlots } from '../lib/appearance'
import { getPhoto, photoScope, preparePhoto, putPhoto } from '../lib/photos'
import { dateKey } from '../lib/dates'
import { zodiacArtwork, zodiacForDate } from '../lib/zodiac'
import { StoredPhoto } from './photo'
import { Button } from './ui'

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
  const position = preferences.backgroundPositions[slot]
  const style = position === undefined ? undefined : { objectPosition: `center ${position}%` }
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
  const [slot, setSlot] = useState('overview-food')
  return (
    <section className="settings-section appearance-settings" data-page-label="ภาพพื้นหลัง">
      <h3>ภาพพื้นหลังของคุณ</h3>
      <p>ปรับภาพแต่ละจุดได้เอง รวมถึงปกสมุดราศี รูปจะรวมใน JSON และซิงก์เมื่อเปิด Firebase Storage</p>
      <div className="appearance-mode">
        <span>โหมดพื้นหลังหน้าภาพรวม</span>
        <div className="button-row">
          <Button
            aria-pressed={preferences.wallpaperMode === 'ambient'}
            variant={preferences.wallpaperMode === 'ambient' ? 'primary' : 'secondary'}
            onClick={() => onSave({ wallpaperMode: 'ambient' })}
          >
            <Layers size={16} />
            บรรยากาศเดิม
          </Button>
          <Button
            aria-pressed={preferences.wallpaperMode === 'royal'}
            variant={preferences.wallpaperMode === 'royal' ? 'primary' : 'secondary'}
            onClick={() => onSave({ wallpaperMode: 'royal', wallpaper: true })}
          >
            <Crown size={16} />
            ราชสำนักแดง–ทอง
          </Button>
        </div>
        <small>พื้นหลังขยับอย่างช้า ๆ ตามตัวเลือกการเคลื่อนไหว</small>
      </div>
      <label className="appearance-opacity">
        ความชัดภาพพื้นหลัง{' '}
        <span className="appearance-opacity-value">
          {Math.round(preferences.backgroundOpacity * 100)}%
        </span>
        <input
          aria-label="ความชัดภาพพื้นหลัง"
          type="range"
          min="0"
          max="100"
          step="5"
          value={Math.round(preferences.backgroundOpacity * 100)}
          onChange={(event) => onSave({ backgroundOpacity: Number(event.target.value) / 100 })}
        />
      </label>
      <label className="appearance-slot">
        รูปที่ต้องการปรับ
        <select
          aria-label="รูปที่ต้องการปรับ"
          value={slot}
          onChange={(event) => setSlot(event.target.value)}
        >
          {[...new Set(appearanceSlots.map((item) => item.group))].map((group) => (
            <optgroup key={group} label={group}>
              {appearanceSlots
                .filter((item) => item.group === group)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      <BackgroundEditor
        key={`${photoScope()}:${slot}`}
        slot={slot}
        preferences={preferences}
        onSave={onSave}
      />
    </section>
  )
}

function BackgroundEditor({
  slot,
  preferences,
  onSave,
}: {
  slot: string
  preferences: Preferences
  onSave: (patch: Partial<Preferences>) => boolean
}) {
  const [pending, setPending] = useState<{ id: string; blob: Blob; url: string } | null>(null)
  const [position, setPosition] = useState(preferences.backgroundPositions[slot] ?? 50)
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [saved, setSaved] = useState(false)
  const mounted = useRef(true),
    input = useRef<HTMLInputElement>(null)
  const definition = appearanceSlots.find((item) => item.id === slot)!
  const fallback = definition.image
    ? `${import.meta.env.BASE_URL}${definition.image}`
    : slot === 'overview-journal'
      ? zodiacArtwork(zodiacForDate(dateKey()).id)
      : ''
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  useEffect(
    () => () => {
      if (pending) URL.revokeObjectURL(pending.url)
    },
    [pending],
  )
  async function choose(file?: File) {
    if (!file) return
    const scope = photoScope()
    setBusy(true)
    setError('')
    setSaved(false)
    try {
      const blob = await preparePhoto(file)
      if (mounted.current && scope === photoScope())
        setPending({ id: uid(), blob, url: URL.createObjectURL(blob) })
    } catch (cause) {
      if (mounted.current)
        setError(cause instanceof Error ? cause.message : 'เตรียมรูปไม่ได้ กรุณาลองใหม่')
    } finally {
      if (mounted.current) setBusy(false)
      if (input.current) input.current.value = ''
    }
  }
  async function save(event: React.FormEvent) {
    event.preventDefault()
    const scope = photoScope()
    setBusy(true)
    setError('')
    setSaved(false)
    try {
      if (pending) await putPhoto(pending.id, pending.blob)
      if (!mounted.current || scope !== photoScope()) return
      const id = pending?.id || preferences.backgroundImages[slot]
      const images = { ...preferences.backgroundImages }
      if (id) images[slot] = id
      if (
        onSave({
          backgroundImages: images,
          backgroundPositions: { ...preferences.backgroundPositions, [slot]: position },
        })
      ) {
        setPending(null)
        setSaved(true)
      } else setError('ยังบันทึกภาพไม่ได้ กรุณาตรวจสถานะข้อมูลแล้วลองอีกครั้ง')
    } catch (cause) {
      if (mounted.current) setError(cause instanceof Error ? cause.message : 'บันทึกภาพไม่สำเร็จ')
    } finally {
      if (mounted.current) setBusy(false)
    }
  }
  function restore() {
    const images = { ...preferences.backgroundImages },
      positions = { ...preferences.backgroundPositions }
    delete images[slot]
    delete positions[slot]
    if (onSave({ backgroundImages: images, backgroundPositions: positions })) {
      setPending(null)
      setPosition(50)
      setSaved(true)
      setError('')
    } else setError('คืนภาพเดิมไม่สำเร็จ กรุณาตรวจสถานะข้อมูล')
  }
  return (
    <form className="background-editor" onSubmit={(event) => void save(event)}>
      <div className="background-preview">
        {pending ? (
          <img
            src={pending.url}
            alt="ตัวอย่างภาพพื้นหลัง"
            style={{ objectPosition: `center ${position}%` }}
          />
        ) : fallback || preferences.backgroundImages[slot] ? (
          <BackgroundPicture
            preferences={{
              ...preferences,
              backgroundPositions: { ...preferences.backgroundPositions, [slot]: position },
            }}
            slot={slot}
            fallback={fallback}
            className="background-preview-image"
          />
        ) : (
          <p>พื้นหลังเรียบ · เลือกรูปเพื่อเพิ่มภาพ</p>
        )}
      </div>
      <input
        ref={input}
        hidden
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        aria-label="อัปโหลดภาพพื้นหลัง"
        onChange={(event) => void choose(event.target.files?.[0])}
      />
      <div className="button-row">
        <Button disabled={busy} onClick={() => input.current?.click()}>
          <Camera size={16} />
          เลือกรูปพื้นหลัง
        </Button>
        <Button
          variant="quiet"
          disabled={
            busy ||
            (!pending &&
              !preferences.backgroundImages[slot] &&
              preferences.backgroundPositions[slot] === undefined)
          }
          onClick={restore}
        >
          <RotateCcw size={15} />
          คืนภาพเดิม
        </Button>
      </div>
      <label>
        ตำแหน่งภาพแนวตั้ง
        <input
          aria-label="ตำแหน่งภาพพื้นหลัง"
          type="range"
          min="0"
          max="100"
          value={position}
          disabled={busy}
          onChange={(event) => {
            setPosition(Number(event.target.value))
            setSaved(false)
          }}
        />
      </label>
      <small>JPG, PNG, WebP หรือ AVIF · ไม่เกิน 15 MB{pending ? ' · รูปที่เลือกยังไม่บันทึก' : ''}</small>
      <div className="button-row">
        <Button type="submit" variant="primary" disabled={busy}>
          <Save size={16} />
          {busy ? 'กำลังเตรียมรูป…' : 'บันทึกภาพพื้นหลัง'}
        </Button>
        {saved && <span role="status">บันทึกภาพพื้นหลังแล้ว</span>}
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}
