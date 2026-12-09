import type { SavePreferences } from '../lib/preference-revisions'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Camera, Check, Move, RotateCcw, Save, Trash2 } from 'lucide-react'
import type { PointerEvent as ReactPointerEvent, CSSProperties } from 'react'
import type { LifeData } from '../lib/model'
import { uid } from '../lib/model'
import {
  appearanceFallback,
  heroSlots,
  imageFrame,
  visibleAppearanceSlots,
} from '../lib/appearance'
import type { ImageFrame } from '../lib/appearance'
import { clamp, dragFrame, frameStyle } from '../lib/image-frame'
import { dateKey } from '../lib/dates'
import { zodiacArtwork, zodiacForDate } from '../lib/zodiac'
import { photoScope, preparePhoto, putPhoto } from '../lib/photos'
import { BackgroundPicture } from './appearance'
import { Button } from './ui'
import { backgroundRevision } from '../lib/preference-revisions'

type Preferences = LifeData['preferences']
function fallbackFor(slot: string) {
  return (
    appearanceFallback(slot) ||
    (['overview-identity', 'overview-journal'].includes(slot)
      ? zodiacArtwork(zodiacForDate(dateKey()).id)
      : '')
  )
}
function slotAspect(slot: string) {
  const extra: Record<string, string> = {
    'goal-spotlight': '.goal-spotlight',
    'calendar-rail': '.calendar-rail',
    'exercise-hero': '.pushup-day',
  }
  const selector =
    extra[slot] ||
    (slot.startsWith('matrix-')
      ? `.matrix-animal-${slot.slice(7)} .matrix-animal-art`
      : slot.startsWith('zodiac-')
        ? `.zodiac-cover[data-sign="${slot.slice(7)}"]`
        : `[data-image-slot="${heroSlots.includes(slot) ? 'overview-identity' : slot}"]`)
  const target = document.querySelector<HTMLElement>(selector)
  const bounds = target?.getBoundingClientRect()
  if (bounds && bounds.width > 0 && bounds.height > 0) return bounds.width / bounds.height
  if (slot === 'goal-spotlight') return 294 / Math.max(300, innerHeight - 230)
  if (slot === 'calendar-rail') return 218 / Math.max(300, innerHeight - 230)
  return heroSlots.includes(slot)
    ? 1
    : slot.startsWith('page-')
      ? innerWidth / innerHeight
      : slot.startsWith('zodiac-')
        ? 1.8
        : slot.startsWith('matrix-')
          ? 1.5
          : 2.4
}

/** Browse editable artwork slots and manage independent focal frames and up to five hero slides. */
export function BackgroundCustomizer({
  preferences,
  onSave,
}: {
  preferences: Preferences
  onSave: SavePreferences
}) {
  const [slot, setSlot] = useState('overview-identity'),
    [group, setGroup] = useState('ภาพหลักวนทุก 10 วินาที')
  const [dirty, setDirty] = useState(false),
    [nextSlot, setNextSlot] = useState('')
  const [editorSession, setEditorSession] = useState(0)
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null),
    latest = useRef(preferences),
    alive = useRef(true)
  useLayoutEffect(() => {
    latest.current = preferences
  }, [preferences])
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  const editor = useRef<HTMLDivElement>(null)
  function select(value: string) {
    if (value === slot) {
      editor.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }
    if (dirty) {
      setNextSlot(value)
      return
    }
    setSlot(value)
    setNextSlot('')
    setDirty(false)
    window.setTimeout(
      () => editor.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      0,
    )
  }
  async function addSlides(files: File[]) {
    if (!files.length) return
    const scope = photoScope()
    const free = heroSlots.filter((key) => !latest.current.backgroundImages[key])
    if (files.length > free.length) {
      setError(`เพิ่มได้อีก ${free.length} รูป · ภาพหลักรวมได้สูงสุด 5 รูป`)
      return
    }
    setBusy(true)
    setError('')
    try {
      const prepared = await Promise.all(
        files.map(async (file) => ({ id: uid(), blob: await preparePhoto(file) })),
      )
      for (const photo of prepared) {
        if (!alive.current || scope !== photoScope()) return
        await putPhoto(photo.id, photo.blob)
      }
      if (!alive.current || scope !== photoScope()) return
      const current = latest.current
      const remaining = heroSlots.filter((key) => !current.backgroundImages[key])
      if (remaining.length < prepared.length) throw new Error('รายการภาพเปลี่ยนไป กรุณาเลือกภาพอีกครั้ง')
      const images = { ...current.backgroundImages },
        frames = { ...current.backgroundFrames }
      prepared.forEach((photo, index) => {
        images[remaining[index]] = photo.id
        frames[remaining[index]] = { x: 50, y: 50, zoom: 1 }
      })
      if (
        !onSave(
          { backgroundImages: images, backgroundFrames: frames },
          {
            kind: 'backgrounds',
            revisions: Object.fromEntries(
              remaining
                .slice(0, prepared.length)
                .map((key) => [key, backgroundRevision(current, key)]),
            ),
          },
        )
      )
        throw new Error('บันทึกภาพไม่ได้ กรุณาตรวจสถานะข้อมูล')
      setSlot(remaining[0])
      setEditorSession((session) => session + 1)
      setGroup('ภาพหลักวนทุก 10 วินาที')
      setDirty(false)
    } catch (cause) {
      if (alive.current) setError(cause instanceof Error ? cause.message : 'เพิ่มภาพไม่ได้')
    } finally {
      if (alive.current) setBusy(false)
      if (input.current) input.current.value = ''
    }
  }
  const definitions = visibleAppearanceSlots.filter((definition) => definition.group === group)
  return (
    <section className="settings-section appearance-settings" data-page-label="ภาพพื้นหลัง">
      <h3>จัดภาพให้เป็นพื้นที่ของคุณ</h3>
      <p>เลือกรูปจากกริด แล้วลากและซูมในกรอบพรีวิว · รูปและจุดโฟกัสรวมไปกับ JSON และ Cloud</p>
      <div className="appearance-category-tabs" role="group" aria-label="หมวดภาพ">
        {[...new Set(visibleAppearanceSlots.map((definition) => definition.group))].map((name) => (
          <button
            type="button"
            key={name}
            aria-pressed={group === name}
            onClick={() => setGroup(name)}
          >
            {name === 'ภาพหลักวนทุก 10 วินาที' ? 'ภาพหลัก 1–5' : name}
          </button>
        ))}
      </div>
      {group === 'ภาพหลักวนทุก 10 วินาที' && (
        <div className="slideshow-upload-bar">
          <span>
            <strong>
              {heroSlots.filter((key) => preferences.backgroundImages[key]).length} / 5 รูป
            </strong>
            <small>เปลี่ยนทุก 10 วินาที · เลือกหลายรูปพร้อมกันได้</small>
          </span>
          <input
            hidden
            ref={input}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/avif"
            aria-label="เพิ่มภาพหลักหลายรูป"
            onChange={(event) => void addSlides([...(event.target.files || [])])}
          />
          <Button
            disabled={busy || heroSlots.every((key) => preferences.backgroundImages[key]) || dirty}
            onClick={() => input.current?.click()}
          >
            <Camera size={16} />
            {busy ? 'กำลังเตรียมรูป…' : 'เพิ่มรูป'}
          </Button>
        </div>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="appearance-image-grid" data-group={group} aria-label="เลือกภาพที่ต้องการปรับ">
        {definitions.map((definition) => (
          <button
            type="button"
            key={definition.id}
            aria-label={definition.label}
            aria-pressed={slot === definition.id}
            disabled={busy}
            onClick={() => select(definition.id)}
          >
            <span
              className="appearance-grid-picture"
              style={{ aspectRatio: slotAspect(definition.id) }}
            >
              {fallbackFor(definition.id) || preferences.backgroundImages[definition.id] ? (
                <BackgroundPicture
                  preferences={preferences}
                  slot={definition.id}
                  fallback={fallbackFor(definition.id)}
                  className="appearance-thumbnail"
                />
              ) : (
                <span className="appearance-empty-photo">
                  <Camera size={22} />
                  <small>{heroSlots.includes(definition.id) ? 'เพิ่มรูป' : 'พื้นหลังเรียบ'}</small>
                </span>
              )}
              {slot === definition.id && (
                <span className="appearance-selected-mark">
                  <Check size={14} />
                </span>
              )}
            </span>
            <span className="appearance-grid-label">{definition.label}</span>
          </button>
        ))}
      </div>
      {nextSlot && (
        <div className="image-switch-warning" role="alert">
          <p>มีการจัดภาพที่ยังไม่บันทึก</p>
          <Button
            onClick={() => {
              setSlot(nextSlot)
              setNextSlot('')
              setDirty(false)
            }}
          >
            ทิ้งการแก้ไขและเปลี่ยนภาพ
          </Button>
          <Button onClick={() => setNextSlot('')}>แก้ภาพนี้ต่อ</Button>
        </div>
      )}
      <div ref={editor}>
        <ImageEditor
          key={`${photoScope()}:${slot}:${editorSession}`}
          slot={slot}
          preferences={preferences}
          onSave={onSave}
          onDirty={setDirty}
        />
      </div>
      <label className="appearance-opacity">
        ความชัดภาพประกอบ <span>{Math.round(preferences.backgroundOpacity * 100)}%</span>
        <input
          aria-label="ความชัดภาพพื้นหลัง"
          type="range"
          min={0}
          max={100}
          step={5}
          value={Math.round(preferences.backgroundOpacity * 100)}
          onChange={(event) => onSave({ backgroundOpacity: Number(event.target.value) / 100 })}
        />
      </label>
      <small>ภาพหลักแสดงเต็ม 100% · ภาพอื่นใช้ค่าความชัดด้านบน</small>
    </section>
  )
}

function ImageEditor({
  slot,
  preferences,
  onSave,
  onDirty,
}: {
  slot: string
  preferences: Preferences
  onSave: SavePreferences
  onDirty: (dirty: boolean) => void
}) {
  const [frame, setFrame] = useState(() => imageFrame(preferences, slot))
  const [baseRevision, setBaseRevision] = useState(() => backgroundRevision(preferences, slot))
  const changedElsewhere = backgroundRevision(preferences, slot) !== baseRevision
  const [pending, setPending] = useState<{ id: string; blob: Blob; url: string } | null>(null)
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [saved, setSaved] = useState(false)
  const canvas = useRef<HTMLDivElement>(null),
    input = useRef<HTMLInputElement>(null),
    alive = useRef(true),
    latest = useRef(preferences)
  const drag = useRef<{
    id: number
    x: number
    y: number
    start: ImageFrame
    frame: ImageFrame
    width: number
    height: number
    naturalWidth: number
    naturalHeight: number
  } | null>(null)
  useLayoutEffect(() => {
    latest.current = preferences
  }, [preferences])
  const definition = visibleAppearanceSlots.find((item) => item.id === slot)!
  const fallback = fallbackFor(slot),
    hasImage = !!(pending || preferences.backgroundImages[slot] || fallback)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  useEffect(
    () => () => {
      if (pending) URL.revokeObjectURL(pending.url)
    },
    [pending],
  )
  function change(next: ImageFrame) {
    setFrame(next)
    setSaved(false)
    onDirty(true)
  }
  function startDrag(event: ReactPointerEvent<HTMLDivElement>) {
    if (busy || event.button !== 0 || drag.current) return
    const image = canvas.current?.querySelector('img'),
      rect = canvas.current?.getBoundingClientRect()
    if (!image?.naturalWidth || !rect) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      start: frame,
      frame,
      width: rect.width,
      height: rect.height,
      naturalWidth: image.naturalWidth,
      naturalHeight: image.naturalHeight,
    }
    event.currentTarget.dataset.dragging = 'true'
  }
  function moveDrag(event: ReactPointerEvent<HTMLDivElement>) {
    const current = drag.current
    if (!current || current.id !== event.pointerId) return
    const next = dragFrame(
      current.start,
      event.clientX - current.x,
      event.clientY - current.y,
      current.width,
      current.height,
      current.naturalWidth,
      current.naturalHeight,
    )
    current.frame = next
    const image = canvas.current?.querySelector('img')
    if (image) {
      const point = `${next.x}% ${next.y}%`
      image.style.objectPosition = point
      image.style.transformOrigin = point
      image.style.scale = String(next.zoom)
    }
  }
  function endDrag(event: ReactPointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== event.pointerId) return
    change(drag.current.frame)
    drag.current = null
    event.currentTarget.dataset.dragging = 'false'
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId)
  }
  async function choose(file?: File) {
    if (!file) return
    const scope = photoScope()
    setBusy(true)
    setError('')
    try {
      const blob = await preparePhoto(file)
      if (alive.current && scope === photoScope()) {
        setPending({ id: uid(), blob, url: URL.createObjectURL(blob) })
        change({ x: 50, y: 50, zoom: 1 })
      }
    } catch (cause) {
      if (alive.current) setError(cause instanceof Error ? cause.message : 'เตรียมรูปไม่ได้')
    } finally {
      if (alive.current) setBusy(false)
      if (input.current) input.current.value = ''
    }
  }
  async function save(event: React.FormEvent) {
    event.preventDefault()
    const scope = photoScope()
    setBusy(true)
    setError('')
    try {
      if (pending) await putPhoto(pending.id, pending.blob)
      if (!alive.current || scope !== photoScope()) return
      const current = latest.current,
        images = { ...current.backgroundImages }
      if (backgroundRevision(current, slot) !== baseRevision)
        throw new Error('ภาพนี้มีฉบับใหม่แล้ว กรุณาเปิดภาพล่าสุดก่อนบันทึก')
      if (pending) images[slot] = pending.id
      const patch = {
        backgroundImages: images,
        backgroundPositions: { ...current.backgroundPositions, [slot]: frame.y },
        backgroundFrames: { ...current.backgroundFrames, [slot]: frame },
      }
      if (!onSave(patch, { kind: 'backgrounds', revisions: { [slot]: baseRevision } }))
        throw new Error('ยังบันทึกภาพไม่ได้ กรุณาตรวจสถานะข้อมูล')
      setBaseRevision(backgroundRevision({ ...current, ...patch }, slot))
      setPending(null)
      setSaved(true)
      onDirty(false)
    } catch (cause) {
      if (alive.current) setError(cause instanceof Error ? cause.message : 'บันทึกภาพไม่สำเร็จ')
    } finally {
      if (alive.current) setBusy(false)
    }
  }
  function restore() {
    if (backgroundRevision(latest.current, slot) !== baseRevision) {
      setError('ภาพนี้มีฉบับใหม่แล้ว กรุณาเปิดภาพล่าสุดก่อนคืนภาพเดิม')
      return
    }
    const images = { ...latest.current.backgroundImages },
      frames = { ...latest.current.backgroundFrames },
      positions = { ...latest.current.backgroundPositions }
    delete images[slot]
    delete frames[slot]
    delete positions[slot]
    if (
      onSave(
        { backgroundImages: images, backgroundFrames: frames, backgroundPositions: positions },
        { kind: 'backgrounds', revisions: { [slot]: baseRevision } },
      )
    ) {
      const restored = {
        ...latest.current,
        backgroundImages: images,
        backgroundFrames: frames,
        backgroundPositions: positions,
      }
      setPending(null)
      setFrame(imageFrame(restored, slot))
      setBaseRevision(backgroundRevision(restored, slot))
      setSaved(true)
      onDirty(false)
      setError('')
    } else setError('คืนภาพเดิมไม่สำเร็จ กรุณาตรวจสถานะข้อมูล')
  }
  const draft = {
    ...preferences,
    backgroundFrames: { ...preferences.backgroundFrames, [slot]: frame },
  }
  return (
    <form className="background-editor image-focus-editor" onSubmit={(event) => void save(event)}>
      <header>
        <span>
          <Move size={17} />
          <strong>{definition.label}</strong>
        </span>
        <small>ลากภาพเพื่อเลื่อนจุดโฟกัส</small>
      </header>
      <div
        ref={canvas}
        className="image-crop-canvas"
        style={
          { aspectRatio: slotAspect(slot), '--preview-aspect': slotAspect(slot) } as CSSProperties
        }
        tabIndex={0}
        role="group"
        aria-label="จัดจุดโฟกัสภาพ ลากหรือใช้ปุ่มลูกศร"
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={(event) => {
          const step = event.shiftKey ? 10 : 2
          if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
            event.preventDefault()
            change({
              ...frame,
              x: clamp(
                frame.x +
                  (event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0),
              ),
              y: clamp(
                frame.y + (event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0),
              ),
            })
          }
        }}
      >
        {pending ? (
          <img src={pending.url} alt="ตัวอย่างภาพพื้นหลัง" style={frameStyle(frame)} draggable={false} />
        ) : hasImage ? (
          <BackgroundPicture
            preferences={draft}
            slot={slot}
            fallback={fallback}
            className="background-preview-image"
          />
        ) : (
          <span className="appearance-empty-photo">
            <Camera size={28} />
            <span>เลือกรูปเพื่อเริ่มจัดภาพ</span>
          </span>
        )}
        <span className="image-crop-guides" aria-hidden="true" />
        <span className="image-crop-live-label" aria-hidden="true">
          {definition.label}
          <small>ขอบเขตภาพที่จะปรากฏ</small>
        </span>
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
              !preferences.backgroundFrames[slot] &&
              preferences.backgroundPositions[slot] === undefined)
          }
          onClick={restore}
        >
          {heroSlots.includes(slot) ? <Trash2 size={15} /> : <RotateCcw size={15} />}
          {heroSlots.includes(slot) ? 'เอารูปนี้ออก' : 'คืนภาพเดิม'}
        </Button>
      </div>
      <label>
        ซูมภาพ <span>{frame.zoom.toFixed(2)}×</span>
        <input
          aria-label="ซูมภาพพื้นหลัง"
          disabled={busy || !hasImage}
          type="range"
          min={1}
          max={4}
          step={0.01}
          value={frame.zoom}
          onChange={(event) => change({ ...frame, zoom: Number(event.target.value) })}
        />
      </label>
      <div className="image-focus-sliders">
        <label>
          ซ้าย–ขวา
          <input
            aria-label="ตำแหน่งภาพแนวนอน"
            disabled={busy || !hasImage}
            type="range"
            min={0}
            max={100}
            value={frame.x}
            onChange={(event) => change({ ...frame, x: Number(event.target.value) })}
          />
        </label>
        <label>
          บน–ล่าง
          <input
            aria-label="ตำแหน่งภาพพื้นหลัง"
            disabled={busy || !hasImage}
            type="range"
            min={0}
            max={100}
            value={frame.y}
            onChange={(event) => change({ ...frame, y: Number(event.target.value) })}
          />
        </label>
      </div>
      <small>JPG, PNG, WebP หรือ AVIF · ไม่เกิน 15 MB ต่อรูป{pending ? ' · รูปที่เลือกยังไม่บันทึก' : ''}</small>
      <div className="button-row">
        <Button type="submit" variant="primary" disabled={busy || !hasImage}>
          <Save size={16} />
          {busy ? 'กำลังเตรียมรูป…' : 'บันทึกภาพพื้นหลัง'}
        </Button>
        <Button disabled={busy} variant="quiet" onClick={() => change({ x: 50, y: 50, zoom: 1 })}>
          <RotateCcw size={15} />
          จัดกึ่งกลาง
        </Button>
        {saved && <span role="status">บันทึกภาพพื้นหลังแล้ว</span>}
        {changedElsewhere && (
          <Button
            disabled={busy}
            onClick={() => {
              setPending(null)
              setFrame(imageFrame(latest.current, slot))
              setBaseRevision(backgroundRevision(latest.current, slot))
              setSaved(false)
              setError('')
              onDirty(false)
            }}
          >
            เปิดภาพล่าสุด
          </Button>
        )}
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}
