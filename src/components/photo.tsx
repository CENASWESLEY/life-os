import { useEffect, useState } from 'react'
import { ImageOff } from 'lucide-react'
import { getPhoto } from '../lib/photos'

export function StoredPhoto({
  id,
  alt,
  className = '',
}: {
  id: string
  alt: string
  className?: string
}) {
  const [url, setURL] = useState(''),
    [failed, setFailed] = useState(false)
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
  }, [id])
  return url ? (
    <img
      className={className}
      src={url}
      alt={alt}
      loading="lazy"
      onError={() => {
        setURL('')
        setFailed(true)
      }}
    />
  ) : (
    <div
      className={`photo-placeholder ${className}`}
      role="img"
      aria-label={failed ? 'หารูปไม่พบ' : 'กำลังเปิดรูป'}
    >
      <ImageOff size={22} />
      {failed && <span>หารูปไม่พบ</span>}
    </div>
  )
}
