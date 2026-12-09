import { useEffect, useState } from 'react'
import { ImageOff } from 'lucide-react'
import type { CSSProperties } from 'react'
import { getPhoto } from '../lib/photos'
import { usePhotoScope } from '../hooks/use-photo-scope'

type StoredPhotoProps = {
  id: string
  alt: string
  className?: string
  style?: CSSProperties
  decorative?: boolean
}

/** Render a scoped uploaded photo and reset loading state when its namespace or ID changes. */
export function StoredPhoto(props: StoredPhotoProps) {
  const scope = usePhotoScope()
  return <ScopedPhoto key={`${scope}:${props.id}`} {...props} />
}

function ScopedPhoto({ id, alt, className = '', style, decorative = false }: StoredPhotoProps) {
  const [url, setURL] = useState(''),
    [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true,
      objectURL = ''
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
  }, [id])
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
