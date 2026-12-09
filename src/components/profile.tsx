import type { SavePreferences } from '../lib/preference-revisions'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Camera, RotateCcw, Save } from 'lucide-react'
import type { LifeData } from '../lib/model'
import { uid } from '../lib/model'
import { photoScope, preparePhoto, putPhoto } from '../lib/photos'
import { StoredPhoto } from './photo'
import { Button } from './ui'
import { profileRevision } from '../lib/preference-revisions'

type Preferences = LifeData['preferences']
/** Render the user profile image with a shared crop, falling back to the bundled identity photograph. */
export function ProfilePhoto({
  preferences,
  className = '',
}: {
  preferences: Preferences
  className?: string
}) {
  const props = {
    style: {
      objectPosition: `center ${preferences.profilePhotoPosition}%`,
      transform: `scale(${className === 'studio-portrait' ? 1 : preferences.profilePhotoZoom})`,
      transformOrigin: `center ${preferences.profilePhotoPosition}%`,
    },
    alt: '',
  }
  return (
    <span
      className={`custom-profile-photo ${className}`}
      role="img"
      aria-label={`รูปโปรไฟล์ ${preferences.profileName}`}
    >
      {preferences.profilePhotoId ? (
        <StoredPhoto id={preferences.profilePhotoId} {...props} />
      ) : (
        <img {...props} src={`${import.meta.env.BASE_URL}images/supavit.jpg`} />
      )}
    </span>
  )
}

/** Edit a profile with scoped photo uploads and optimistic stale-form protection. */
export function ProfileSettings({
  preferences,
  onSave,
}: {
  preferences: Preferences
  onSave: SavePreferences
}) {
  const [name, setName] = useState(preferences.profileName)
  const [photoId, setPhotoId] = useState(preferences.profilePhotoId)
  const [position, setPosition] = useState(preferences.profilePhotoPosition)
  const [zoom, setZoom] = useState(preferences.profilePhotoZoom)
  const [pendingPhoto, setPendingPhoto] = useState<{ id: string; blob: Blob; url: string } | null>(
    null,
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [baseRevision, setBaseRevision] = useState(() => profileRevision(preferences))
  const latest = useRef(preferences)
  useLayoutEffect(() => {
    latest.current = preferences
  }, [preferences])
  const changedElsewhere = profileRevision(preferences) !== baseRevision
  const mounted = useRef(true)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  useEffect(
    () => () => {
      if (pendingPhoto) URL.revokeObjectURL(pendingPhoto.url)
    },
    [pendingPhoto],
  )
  const preview = {
    ...preferences,
    profileName: name || preferences.profileName,
    profilePhotoId: photoId,
    profilePhotoPosition: position,
    profilePhotoZoom: zoom,
  }
  async function choosePhoto(file?: File) {
    if (!file) return
    const scope = photoScope()
    setBusy(true)
    setError('')
    setSaved(false)
    try {
      const blob = await preparePhoto(file)
      if (!mounted.current || photoScope() !== scope) return
      const id = uid()
      setPendingPhoto({ id, blob, url: URL.createObjectURL(blob) })
      setPhotoId(id)
      setPosition(25)
      setZoom(1)
    } catch (cause) {
      if (mounted.current)
        setError(cause instanceof Error ? cause.message : 'เตรียมรูปไม่สำเร็จ กรุณาลองใหม่')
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
      if (pendingPhoto && photoId === pendingPhoto.id) await putPhoto(photoId, pendingPhoto.blob)
      if (!mounted.current || scope !== photoScope()) return
      if (profileRevision(latest.current) !== baseRevision)
        throw new Error('โปรไฟล์มีฉบับใหม่แล้ว กรุณาเปิดฉบับล่าสุดก่อนบันทึก')
      const patch = {
        profileName: name.trim(),
        profilePhotoId: photoId,
        profilePhotoPosition: position,
        profilePhotoZoom: zoom,
      }
      const success = onSave(patch, { kind: 'profile', revision: baseRevision })
      if (success) {
        setBaseRevision(profileRevision({ ...latest.current, ...patch }))
        setPendingPhoto(null)
        setSaved(true)
      } else setError('ยังบันทึกโปรไฟล์ไม่ได้ กรุณาตรวจสถานะข้อมูลแล้วลองอีกครั้ง')
    } catch (cause) {
      if (mounted.current)
        setError(cause instanceof Error ? cause.message : 'บันทึกรูปไม่สำเร็จ กรุณาลองใหม่')
    } finally {
      if (mounted.current) setBusy(false)
    }
  }
  return (
    <section className="settings-section" data-page-label="โปรไฟล์">
      <h3>โปรไฟล์ของคุณ</h3>
      <p>ชื่อและรูปที่ใช้ในพื้นที่ส่วนตัว ปรับตำแหน่งให้เห็นใบหน้าและช่วงคอได้</p>
      <form className="profile-editor" onSubmit={(event) => void save(event)}>
        <div className="profile-preview-row">
          {pendingPhoto && photoId === pendingPhoto.id ? (
            <span className="custom-profile-photo profile-preview">
              <img
                src={pendingPhoto.url}
                style={{
                  objectPosition: `center ${position}%`,
                  transform: `scale(${zoom})`,
                  transformOrigin: `center ${position}%`,
                }}
                alt="ตัวอย่างรูปโปรไฟล์"
              />
            </span>
          ) : (
            <ProfilePhoto preferences={preview} className="profile-preview" />
          )}
          <div>
            <Button disabled={busy} onClick={() => input.current?.click()}>
              <Camera size={16} />
              เลือกรูปของคุณ
            </Button>
            <small>JPG, PNG, WebP หรือ AVIF · ไม่เกิน 15 MB</small>
            <input
              ref={input}
              hidden
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              aria-label="อัปโหลดรูปโปรไฟล์"
              onChange={(event) => void choosePhoto(event.target.files?.[0])}
            />
            <Button
              variant="quiet"
              disabled={busy || (!photoId && !pendingPhoto)}
              onClick={() => {
                setPhotoId('')
                setPendingPhoto(null)
                setPosition(25)
                setZoom(2.2)
                setSaved(false)
              }}
            >
              <RotateCcw size={14} />
              ใช้รูปเดิม
            </Button>
          </div>
        </div>
        <label>
          ตำแหน่งรูปแนวตั้ง
          <input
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
        <label>
          ซูมรูปโปรไฟล์
          <input
            type="range"
            min="1"
            max="4"
            step="0.1"
            value={zoom}
            disabled={busy}
            onChange={(event) => {
              setZoom(Number(event.target.value))
              setSaved(false)
            }}
          />
        </label>
        <label>
          ชื่อที่แสดง
          <input
            required
            maxLength={80}
            value={name}
            disabled={busy}
            autoComplete="name"
            onChange={(event) => {
              setName(event.target.value)
              setSaved(false)
            }}
          />
        </label>
        <div className="button-row">
          <Button type="submit" variant="primary" disabled={busy || !name.trim()}>
            <Save size={16} />
            {busy ? 'กำลังเตรียมรูป…' : 'บันทึกโปรไฟล์'}
          </Button>
          {saved && <span role="status">บันทึกโปรไฟล์แล้ว</span>}
          {changedElsewhere && (
            <Button
              disabled={busy}
              onClick={() => {
                const current = latest.current
                setName(current.profileName)
                setPhotoId(current.profilePhotoId)
                setPosition(current.profilePhotoPosition)
                setZoom(current.profilePhotoZoom)
                setPendingPhoto(null)
                setBaseRevision(profileRevision(current))
                setSaved(false)
                setError('')
              }}
            >
              เปิดโปรไฟล์ล่าสุด
            </Button>
          )}
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </section>
  )
}
