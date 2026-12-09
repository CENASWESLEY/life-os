import { BookOpen, X } from 'lucide-react'
import { navigation } from '../lib/navigation'
import type { Page } from '../lib/model'

/** Render the modal route menu with focus handling and explicit dismissal. */
export function NavigationMenu({
  open,
  page,
  instant,
  onClose,
  onNavigate,
  onReview,
  profileName,
}: {
  open: boolean
  page: Page
  instant: boolean
  onClose: () => void
  onNavigate: (page: Page) => void
  onReview: () => void
  profileName: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    if (!open) {
      if (dialog.open) dialog.close()
      return
    }
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialog.showModal()
    return () => {
      document.body.style.overflow = overflow
      if (dialog.open) dialog.close()
    }
  }, [open])
  return (
    <dialog
      ref={ref}
      id="life-navigation"
      aria-hidden={!open}
      inert={!open}
      className="navigation-dialog"
      aria-labelledby="navigation-title"
      data-instant={instant}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === ref.current) {
          const rect = ref.current.getBoundingClientRect()
          if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          )
            onClose()
        }
      }}
    >
      <div className="navigation-heading">
        <div>
          <h2 id="navigation-title">เลือกพื้นที่ของคุณ</h2>
          <p>{profileName}</p>
        </div>
        <button className="icon-button" onClick={onClose} aria-label="ปิดเมนู">
          <X size={21} />
        </button>
      </div>
      <nav className="navigation-tabs" aria-label="เมนูหลัก">
        {navigation.map((item) => (
          <button
            key={item.id}
            aria-label={item.label}
            className={page === item.id ? 'selected' : ''}
            aria-current={page === item.id ? 'page' : undefined}
            onClick={() => {
              onNavigate(item.id)
              onClose()
            }}
          >
            <item.icon size={24} />
            <span>
              <strong>{item.label}</strong>
              <small>{item.description}</small>
            </span>
          </button>
        ))}
      </nav>
      <div className="navigation-footer">
        <span>Life, at your own pace.</span>
        <button
          className="text-button"
          onClick={() => {
            onClose()
            onReview()
          }}
        >
          <BookOpen size={17} />
          ทบทวนสัปดาห์
        </button>
      </div>
    </dialog>
  )
}

/** Render decorative layers and synchronize motion pausing with tab visibility and user preferences. */
export function AmbientBackdrop({ enabled, motion }: { enabled: boolean; motion: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const sync = () => {
      if (ref.current) ref.current.dataset.paused = String(document.hidden || !motion)
      document.documentElement.dataset.ambientPaused = String(document.hidden || !motion)
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => {
      document.removeEventListener('visibilitychange', sync)
      delete document.documentElement.dataset.ambientPaused
    }
  }, [motion])
  return (
    <div className="ambient-surface" ref={ref} data-enabled={enabled} aria-hidden="true">
      <div className="ambient-photo" />
      <div className="culinary-page-art" />
      <div className="ambient-veil" />
      <div className="ambient-ribbon ambient-mint" />
      <div className="ambient-ribbon ambient-peach" />
      <div className="ambient-ribbon ambient-lilac" />
    </div>
  )
}
import { useEffect, useRef } from 'react'
