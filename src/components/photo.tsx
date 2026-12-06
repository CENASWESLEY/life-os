import { useEffect, useState } from 'react'
import { ImageOff } from 'lucide-react'
import type { CSSProperties } from 'react'
import { getPhoto, photoScope } from '../lib/photos'

export function StoredPhoto({
  id,
  alt,
  className = '',
  style,
  decorative = false,
}: {
  id: string
  alt: string
  className?: string
  style?: CSSProperties
  decorative?: boolean
}) {
  const [url, setURL] = useState(''),
    [failed, setFailed] = useState(false)
  const [scope, setScope] = useState(photoScope)
  useEffect(() => {
    const sync = () => setScope(photoScope())
    window.addEventListener('life-os-photo-scope', sync)
    return () => window.removeEventListener('life-os-photo-scope', sync)
  }, [])
  useEffect(() => {
    let active = true,
      objectURL = ''
    setURL('')
    setFailed(false)
    getPhoto(id)
      .then((blob) => {
        if (!active) return
        if (!blob) {
          setFailed(true)
          return
        }
        objectURL = URL.createObjectURL(blob)
        setURL(objectURL)
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
      if (objectURL) URL.revokeObjectURL(objectURL)
    }
  }, [id, scope])
  return url ? (
    <img
      className={className}
      style={style}
      src={url}
      alt={alt}
      aria-hidden={decorative || undefined}
      loading="lazy"
      onError={() => {
        setURL('')
        setFailed(true)
      }}
    />
  ) : (
    <div
      className={`photo-placeholder ${className}`}
      style={style}
      role="img"
      aria-hidden={decorative || undefined}
      aria-label={failed ? 'หารูปไม่พบ' : 'กำลังเปิดรูป'}
    >
      <ImageOff size={22} />
      {failed && <span>หารูปไม่พบ</span>}
    </div>
  )
}
