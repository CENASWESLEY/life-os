import { applyPreferenceEdit } from './lib/preference-revisions'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  CircleCheck,
  HardDrive,
  Cloud,
  Plus,
  Search,
  Menu,
  Moon,
  X,
  AlertCircle,
} from 'lucide-react'
import type {
  EntryKind,
  Goal,
  LifeData,
  LifeEvent,
  Meal,
  Note,
  Page,
  Task,
  Workout,
  JournalEntry,
  AnnualReview,
} from './lib/model'
import { dataSchema, demoData, emptyData, toggleTask } from './lib/model'
import { dateKey, formatDate, weekStart } from './lib/dates'
import { loadData, saveData, STORAGE_KEY } from './lib/storage'
import { clearPhotos } from './lib/photos'
import { clearJournalDrafts } from './lib/journal-drafts'
import { clearAnnualDrafts } from './lib/annual-review-drafts'
import { applyAnnualReview } from './lib/annual-review'
import { useCloudSync } from './lib/cloud/use-cloud-sync'
import { EntryEditor } from './components/editors'
import type { EditorTarget } from './components/editors'
import { ReviewDialog, SearchDialog, SettingsDialog } from './components/utilities'
import { HealthEditor } from './components/health'
import type { HealthTarget } from './components/health'
import { Station } from './components/station'
import { ProfilePhoto } from './components/profile'
import { useAppearanceVariables } from './hooks/use-appearance-variables'
import { preferencePhotoIds } from './lib/appearance'
import { NavigationMenu, AmbientBackdrop } from './components/navigation'
import { navigation } from './lib/navigation'
import './App.css'
import './life-v2.css'
import './workspace.css'
import './health-journal.css'
import './studio.css'
import './atmosphere.css'
import './cloud.css'
import './daily-journal.css'
import './zodiac-journal.css'
import './personal-atmosphere.css'
import './eisenhower.css'
import './studio-refresh.css'
import './task-workspace.css'
import './studio-refinements.css'
import './overview-experience.css'
import './culinary.css'
import { zodiacArtwork, zodiacForDate } from './lib/zodiac'
import { equal } from './lib/cloud/records'

type EditableKind = EntryKind | HealthTarget['kind']
type EditableRecord = Task | LifeEvent | Goal | Note | Meal | Workout

/** Read the record being edited; its immutable snapshot guards saves and deletions. */
function editableRecord(
  data: LifeData,
  kind: EditableKind,
  id?: string,
): EditableRecord | undefined {
  const collection = {
    task: 'tasks',
    event: 'events',
    goal: 'goals',
    note: 'notes',
    meal: 'meals',
    workout: 'workouts',
  } as const
  return data[collection[kind]].find((record) => record.id === id)
}

type Overlay =
  | {
      type: 'edit'
      target: EditorTarget
      instant?: boolean
      original?: EditableRecord
      generation?: number
    }
  | { type: 'health'; target: HealthTarget; original?: EditableRecord; generation?: number }
  | { type: 'search' | 'settings' | 'review' }
  | null
function initialPage(): Page {
  const value = location.hash.replace('#', '')
  return navigation.find((item) => item.id === value)?.id || 'overview'
}

export default function App() {
  const [loaded] = useState(() => {
      const loaded = loadData()
      const theme = new URLSearchParams(location.search).get('theme')
      if (theme === 'aurora' || theme === 'gold' || theme === 'ivory') {
        loaded.data = { ...loaded.data, preferences: { ...loaded.data.preferences, theme } }
      }
      return loaded
    }),
    [data, setData] = useState(loaded.data),
    dataRef = useRef(data)
  const [storageError, setStorageError] = useState(loaded.error),
    [recovery, setRecovery] = useState(loaded.recovery)
  const [page, setPage] = useState<Page>(initialPage),
    [overlay, setOverlay] = useState<Overlay>(null),
    [notice, setNotice] = useState('')
  const [today, setToday] = useState(dateKey)
  const appearanceVariables = useAppearanceVariables(data.preferences)
  const [journalDate, setJournalDate] = useState('')
  const [menuOpen, setMenuOpen] = useState(false),
    [menuInstant, setMenuInstant] = useState(false)
  const pageTitle = navigation.find((item) => item.id === page)!.label
  const notify = useCallback((message: string) => setNotice(message), [])
  const edit = useCallback(
    (target: EditorTarget, instant = false) =>
      setOverlay({
        type: 'edit',
        target,
        instant,
        original: editableRecord(dataRef.current, target.kind, target.id),
      }),
    [],
  )
  const close = useCallback(() => setOverlay(null), [])
  const acceptCloudData = useCallback((next: LifeData) => {
    dataRef.current = next
    setData(next)
  }, [])
  const changeCloudAccount = useCallback(() => {
    close()
    const local = loadData()
    setRecovery(local.recovery)
    setStorageError(local.error)
  }, [close])
  const cloud = useCloudSync(acceptCloudData, changeCloudAccount)
  const { isActive: isCloudActive } = cloud
  const editHealth = useCallback(
    (target: HealthTarget) =>
      setOverlay({
        type: 'health',
        target,
        original: editableRecord(dataRef.current, target.kind, target.id),
      }),
    [],
  )

  const editorConflict =
    (overlay?.type === 'edit' || overlay?.type === 'health') &&
    !!overlay.target.id &&
    (!overlay.original ||
      !equal(overlay.original, editableRecord(data, overlay.target.kind, overlay.target.id)))

  function acceptEditorWrite(kind: EditableKind, id: string) {
    if (overlay?.type !== 'edit' && overlay?.type !== 'health') return false
    const current = editableRecord(dataRef.current, kind, id)
    const valid = overlay.target.id
      ? overlay.target.id === id && !!overlay.original && equal(overlay.original, current)
      : !current
    if (!valid) notify('รายการนี้มีการเปลี่ยนแปลงแล้ว คัดลอกฉบับร่างก่อนเปิดฉบับล่าสุด')
    return valid
  }

  function reloadEditor() {
    if (overlay?.type !== 'edit' && overlay?.type !== 'health') return
    const original = editableRecord(dataRef.current, overlay.target.kind, overlay.target.id)
    if (!original) {
      close()
      notify('รายการนี้ถูกลบแล้ว')
      return
    }
    setOverlay({ ...overlay, original, generation: (overlay.generation || 0) + 1 })
  }

  useEffect(() => {
    document.documentElement.dataset.theme = data.preferences.theme
    document.documentElement.dataset.motion = data.preferences.motion ? 'on' : 'off'
    document.documentElement.dataset.page = page
    delete document.documentElement.dataset.wallpaperMode
  }, [data.preferences.theme, data.preferences.motion, page])

  useEffect(() => {
    const url = new URL(location.href)
    if (!['ivory', 'gold', 'aurora'].includes(url.searchParams.get('theme') || '')) return
    url.searchParams.delete('theme')
    history.replaceState(null, '', url)
    if (!loaded.recovery) {
      try {
        saveData(loaded.data)
      } catch {
        /* The normal save path reports storage failures. */
      }
    }
  }, [loaded])

  useEffect(() => {
    const sync = () =>
      document.documentElement.style.setProperty(
        '--viewport-height',
        (window.visualViewport?.height || innerHeight) + 'px',
      )
    sync()
    window.addEventListener('resize', sync)
    window.visualViewport?.addEventListener('resize', sync)
    return () => {
      window.removeEventListener('resize', sync)
      window.visualViewport?.removeEventListener('resize', sync)
    }
  }, [])

  /** Persist a mutation; journal edits keep their draft and original revision if persistence fails. */
  function update(
    transform: (current: LifeData) => LifeData,
    message: string,
    { replace = false, retainInMemoryOnFailure = true } = {},
  ) {
    const next = transform(dataRef.current)
    if (cloud.active) {
      if (cloud.busy) {
        notify('กำลังเปลี่ยนข้อมูล Cloud กรุณารอสักครู่')
        return false
      }
      const saved = cloud.save(dataRef.current, next)
      if (saved) notify(message)
      else notify('ยังบันทึกการเปลี่ยนแปลงนี้ไม่ได้ กรุณาตรวจสถานะ Cloud ในหน้าตั้งค่า')
      return saved
    }
    const publish = () => {
      dataRef.current = next
      setData(next)
    }
    if (recovery && !replace) {
      if (retainInMemoryOnFailure) publish()
      notify('เปลี่ยนแปลงในหน้านี้แล้ว แต่ยังไม่ได้บันทึกทับข้อมูลเดิม กรุณาดูหน้าตั้งค่า')
      return false
    }
    try {
      saveData(next)
      publish()
      setRecovery(null)
      setStorageError('')
      notify(message)
      return true
    } catch {
      if (retainInMemoryOnFailure) publish()
      setStorageError('บันทึกในเบราว์เซอร์ไม่สำเร็จ การเปลี่ยนแปลงอยู่ในหน้านี้ กรุณาส่งออกสำเนาในหน้าตั้งค่าก่อนปิด')
      notify('ยังบันทึกลงอุปกรณ์ไม่ได้ เปิดตั้งค่าเพื่อส่งออกข้อมูล')
      return false
    }
  }
  function navigate(next: Page) {
    const target = navigation.some((item) => item.id === next) ? next : 'overview'
    setPage(target)
    location.hash = target
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  useEffect(() => {
    const midnight = new Date()
    midnight.setHours(24, 0, 0, 0)
    const timer = setTimeout(
      () => setToday(dateKey()),
      Math.max(1, midnight.getTime() - Date.now()),
    )
    return () => clearTimeout(timer)
  }, [today])

  useEffect(() => {
    const hashChange = () => {
      if (location.hash !== '#main-content') setPage(initialPage())
    }
    window.addEventListener('hashchange', hashChange)
    const refreshDay = () => setToday(dateKey())
    const clock = setInterval(refreshDay, 30000)
    window.addEventListener('focus', refreshDay)
    document.addEventListener('visibilitychange', refreshDay)
    const crossTab = (event: StorageEvent) => {
      if (isCloudActive()) return
      if (event.key !== STORAGE_KEY || event.newValue === null) return
      try {
        const next = dataSchema.parse(JSON.parse(event.newValue))
        dataRef.current = next
        setData(next)
        notify('อัปเดตข้อมูลจากอีกหน้าต่างแล้ว')
      } catch {
        setStorageError('ข้อมูลจากอีกหน้าต่างอ่านไม่ได้ กรุณาส่งออกสำเนาปัจจุบันไว้ก่อน')
      }
    }
    window.addEventListener('storage', crossTab)
    return () => {
      clearInterval(clock)
      window.removeEventListener('focus', refreshDay)
      document.removeEventListener('visibilitychange', refreshDay)
      window.removeEventListener('hashchange', hashChange)
      window.removeEventListener('storage', crossTab)
    }
  }, [notify, isCloudActive])
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      if (event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)) {
        if (overlay || menuOpen) return
        event.preventDefault()
        setOverlay({ type: 'search' })
        return
      }
      if (overlay || menuOpen || target.closest('input,textarea,select,[contenteditable="true"]'))
        return
      if (event.key.toLowerCase() === 'n' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault()
        edit({ kind: 'task' }, true)
      }
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [edit, overlay, menuOpen])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 6500)
    return () => clearTimeout(timer)
  }, [notice])
  useEffect(() => {
    document.title = `${pageTitle} · Life OS`
  }, [pageTitle])

  function saveEntry(kind: EntryKind, entry: Task | LifeEvent | Goal | Note) {
    if (!acceptEditorWrite(kind, entry.id)) return
    const saved = update((current) => {
      const key = { task: 'tasks', event: 'events', goal: 'goals', note: 'notes' }[kind] as
        'tasks' | 'events' | 'goals' | 'notes'
      const collection = current[key]
      return {
        ...current,
        [key]: collection.some((item) => item.id === entry.id)
          ? collection.map((item) => (item.id === entry.id ? entry : item))
          : [...collection, entry],
      }
    }, 'บันทึกแล้ว')
    if (saved || !cloud.active) close()
  }
  function deleteEntry(kind: EntryKind, id: string) {
    if (!acceptEditorWrite(kind, id)) return
    const saved = update((current) => {
      if (kind === 'goal')
        return {
          ...current,
          goals: current.goals.filter((goal) => goal.id !== id),
          tasks: current.tasks.map((task) => (task.goalId === id ? { ...task, goalId: '' } : task)),
          notes: current.notes.map((note) => (note.goalId === id ? { ...note, goalId: '' } : note)),
        }
      if (kind === 'task')
        return { ...current, tasks: current.tasks.filter((task) => task.id !== id) }
      if (kind === 'event')
        return { ...current, events: current.events.filter((event) => event.id !== id) }
      return { ...current, notes: current.notes.filter((note) => note.id !== id) }
    }, 'ลบรายการแล้ว')
    if (saved || !cloud.active) close()
  }
  function saveHealth(kind: HealthTarget['kind'], entry: Workout | Meal) {
    if (!acceptEditorWrite(kind, entry.id)) return
    const saved = update((current) => {
      if (kind === 'workout') {
        const item = entry as Workout
        return {
          ...current,
          workouts: current.workouts.some((row) => row.id === item.id)
            ? current.workouts.map((row) => (row.id === item.id ? item : row))
            : [...current.workouts, item],
        }
      }
      const item = entry as Meal
      return {
        ...current,
        meals: current.meals.some((row) => row.id === item.id)
          ? current.meals.map((row) => (row.id === item.id ? item : row))
          : [...current.meals, item],
      }
    }, 'เก็บบันทึกแล้ว')
    if (saved || !cloud.active) close()
  }
  function deleteHealth(kind: HealthTarget['kind'], id: string) {
    if (!acceptEditorWrite(kind, id)) return
    const saved = update(
      (current) =>
        kind === 'workout'
          ? { ...current, workouts: current.workouts.filter((item) => item.id !== id) }
          : { ...current, meals: current.meals.filter((item) => item.id !== id) },
      'ลบบันทึกแล้ว',
    )
    if (saved || !cloud.active) close()
  }
  const toggle = (id: string) => update((current) => toggleTask(current, id, today), 'อัปเดตงานแล้ว')
  const demo = () => {
    if (
      dataRef.current.tasks.length +
        dataRef.current.events.length +
        dataRef.current.goals.length +
        dataRef.current.notes.length +
        dataRef.current.workouts.length +
        dataRef.current.meals.length +
        dataRef.current.journal.length +
        dataRef.current.annualReviews.length >
      0
    )
      return
    update(
      (current) => ({ ...demoData(today), preferences: current.preferences }),
      'เพิ่มข้อมูลตัวอย่างแล้ว ทุกอย่างแก้ไขหรือลบได้',
    )
  }
  const props = {
    data,
    today,
    onEdit: edit,
    onToggle: toggle,
    onNavigate: navigate,
    onReview: () => setOverlay({ type: 'review' } as const),
    onDemo: demo,
    journalDate,
    onJournal: (date: string) => {
      setJournalDate(date)
      navigate('journal')
    },
    onSaveJournal: (entry: JournalEntry, expectedUpdatedAt: string) => {
      const current = dataRef.current.journal.find((row) => row.date === entry.date)
      if ((current?.updatedAt || '') !== expectedUpdatedAt) {
        notify('บันทึกวันนี้มีฉบับใหม่แล้ว กรุณาคัดลอกฉบับร่างก่อนเปิดฉบับล่าสุด')
        return false
      }
      return update(
        (data) => ({
          ...data,
          journal: [...data.journal.filter((row) => row.date !== entry.date), entry],
        }),
        'บันทึกลงสมุดแล้ว',
        { retainInMemoryOnFailure: false },
      )
    },
    onSaveAnnualReview: (entry: AnnualReview, expectedUpdatedAt: string) => {
      const next = applyAnnualReview(dataRef.current, entry, expectedUpdatedAt)
      if (!next) {
        notify('รีวิวปีนี้มีฉบับใหม่แล้ว กรุณาคัดลอกฉบับร่างก่อนเปิดฉบับล่าสุด')
        return false
      }
      return update(() => next, 'บันทึกรีวิวและเป้าหมายรายปีแล้ว', { retainInMemoryOnFailure: false })
    },
    onDeleteJournal: (entry: JournalEntry) => {
      if (
        dataRef.current.journal.find((row) => row.id === entry.id)?.updatedAt !== entry.updatedAt
      ) {
        notify('บันทึกมีการเปลี่ยนแปลง กรุณาเปิดฉบับล่าสุดก่อนลบ')
        return false
      }
      return update(
        (data) => ({ ...data, journal: data.journal.filter((row) => row.id !== entry.id) }),
        'ลบหน้าบันทึกแล้ว',
        { retainInMemoryOnFailure: false },
      )
    },
  }

  return (
    <div
      className="app-shell"
      data-page={page}
      style={
        {
          ...appearanceVariables,
          '--current-zodiac': `url("${zodiacArtwork(zodiacForDate(today).id)}")`,
        } as React.CSSProperties
      }
    >
      <AmbientBackdrop enabled={data.preferences.wallpaper} motion={data.preferences.motion} />
      <a className="skip-link" href="#main-content">
        ข้ามไปเนื้อหา
      </a>
      <div className="workspace">
        <header className="app-header">
          <div className="header-identity">
            <button
              className="menu-trigger"
              aria-label="เปิดเมนูหลัก"
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              aria-controls="life-navigation"
              onClick={(event) => {
                setMenuInstant(event.detail === 0)
                setMenuOpen(true)
              }}
            >
              <Menu size={21} />
              <span>เมนู</span>
            </button>
            <button
              className="compact-wordmark"
              onClick={() => navigate('overview')}
              aria-label="Life OS หน้าหลัก"
            >
              life <span>/</span> <em>os</em>
            </button>
            <span className="current-page-name">{pageTitle}</span>
          </div>
          <nav className="fullpage-nav" aria-label="พื้นที่หลัก">
            {navigation.map((item) => (
              <button
                type="button"
                key={item.id}
                aria-current={page === item.id ? 'page' : undefined}
                onClick={() => navigate(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>
          <div className="header-actions">
            <button
              className="icon-button"
              aria-label="ค้นหาทั้งระบบ"
              onClick={() => setOverlay({ type: 'search' })}
            >
              <Search size={20} />
            </button>
            <button
              className="icon-button theme-toggle"
              aria-label={data.preferences.theme !== 'gold' ? 'เปลี่ยนเป็นธีมดำทอง' : 'เปลี่ยนเป็นธีมงาช้าง'}
              onClick={() =>
                update(
                  (current) => ({
                    ...current,
                    preferences: {
                      ...current.preferences,
                      theme: current.preferences.theme !== 'gold' ? 'gold' : 'ivory',
                    },
                  }),
                  'เปลี่ยนธีมแล้ว',
                )
              }
            >
              <Moon size={19} />
            </button>
            <button
              className="icon-button"
              aria-label="สำรองข้อมูล"
              onClick={() => setOverlay({ type: 'settings' })}
            >
              <HardDrive size={18} />
            </button>
            {cloud.active && (
              <button
                className="icon-button cloud-status"
                aria-label={`สถานะข้อมูล: ${cloud.label}`}
                onClick={() => setOverlay({ type: 'settings' })}
              >
                <Cloud size={17} />
                <span className="sr-only">{cloud.label}</span>
              </button>
            )}
            <button
              className="header-capture"
              aria-label="จดเพิ่ม"
              title="จดเพิ่ม"
              onClick={() => edit({ kind: 'task' })}
            >
              <Plus size={18} />
              <span>จดเพิ่ม</span>
            </button>
            <button
              className="header-profile"
              onClick={() => setOverlay({ type: 'settings' })}
              aria-label={`${data.preferences.profileName} · ตั้งค่าและข้อมูล`}
            >
              <ProfilePhoto preferences={data.preferences} className="profile-avatar-photo" />
              <span>
                {data.preferences.profileName}
                <small>Personal space</small>
              </span>
            </button>
          </div>
        </header>

        {storageError && !cloud.active && (
          <div className="storage-alert" role="alert">
            <AlertCircle size={19} />
            <p>{storageError}</p>
            <button onClick={() => setOverlay({ type: 'settings' })}>เปิดตั้งค่า</button>
          </div>
        )}
        <main id="main-content" className="page-content">
          <Station key={page} {...props} page={page} onHealth={editHealth} />
        </main>
      </div>
      <NavigationMenu
        open={menuOpen}
        instant={menuInstant}
        page={page}
        onClose={() => setMenuOpen(false)}
        onNavigate={navigate}
        onReview={() => setOverlay({ type: 'review' })}
        profileName={data.preferences.profileName}
      />
      {notice && (
        <div className="toast" role="status" aria-live="polite">
          <CircleCheck size={18} />
          <span>{notice}</span>
          <button className="icon-button" onClick={() => setNotice('')} aria-label="ปิดข้อความ">
            <X size={16} />
          </button>
        </div>
      )}
      {overlay?.type === 'edit' && (
        <EntryEditor
          key={`${overlay.target.kind}-${overlay.target.id || 'new'}-${overlay.generation || 0}`}
          target={overlay.target}
          instant={overlay.instant}
          data={data}
          onSave={saveEntry}
          onDelete={deleteEntry}
          onClose={close}
          conflict={editorConflict}
          onReload={reloadEditor}
        />
      )}
      {overlay?.type === 'search' && (
        <SearchDialog
          data={data}
          onClose={close}
          onOpen={edit}
          onJournal={(date) => {
            setJournalDate(date)
            navigate('journal')
            close()
          }}
        />
      )}
      {overlay?.type === 'health' && (
        <HealthEditor
          key={`${overlay.target.id || overlay.target.kind}-${overlay.generation || 0}`}
          target={overlay.target}
          data={data}
          today={today}
          onSave={saveHealth}
          onDelete={deleteHealth}
          onClose={close}
          conflict={editorConflict}
          onReload={reloadEditor}
        />
      )}
      {overlay?.type === 'settings' && (
        <SettingsDialog
          cloud={cloud}
          data={data}
          storageError={cloud.active ? '' : storageError}
          recovery={cloud.active ? null : recovery}
          onClose={close}
          onNotify={notify}
          onPreferences={(patch, guard) => {
            const preferences = applyPreferenceEdit(dataRef.current.preferences, patch, guard)
            if (!preferences) {
              notify('การตั้งค่านี้มีฉบับใหม่แล้ว กรุณาเปิดฉบับล่าสุดก่อนบันทึก')
              return false
            }
            return update((current) => ({ ...current, preferences }), 'บันทึกการตั้งค่าแล้ว', {
              retainInMemoryOnFailure: false,
            })
          }}
          onReplace={(next) => update(() => next, 'นำเข้าข้อมูลสำเร็จแล้ว', { replace: true })}
          onReset={() => {
            const saved = update(
              (current) => ({ ...emptyData(), preferences: current.preferences }),
              'เริ่มพื้นที่ใหม่แล้ว',
              { replace: true },
            )
            if (saved && !cloud.active)
              void clearPhotos(preferencePhotoIds(dataRef.current.preferences)).catch(() =>
                notify('ล้างข้อความแล้ว แต่ล้างที่เก็บรูปไม่สำเร็จ กรุณาลองใหม่จากหน้าตั้งค่า'),
              )
            if (saved) {
              try {
                clearJournalDrafts()
                clearAnnualDrafts()
              } catch {
                notify('ล้างบันทึกแล้ว แต่ล้างฉบับร่างไม่สำเร็จ กรุณาลองใหม่')
              }
            }
          }}
        />
      )}
      {overlay?.type === 'review' && (
        <ReviewDialog
          data={data}
          today={today}
          onClose={close}
          onEdit={edit}
          onToggle={toggle}
          onSave={(review) => {
            const saved = update((current) => {
              const id = `review-${weekStart(today)}`
              const note: Note = {
                id,
                title: `ทบทวนสัปดาห์ ${formatDate(weekStart(today), { day: 'numeric', month: 'short', year: 'numeric' })}`,
                body: `สิ่งที่ได้เรียนรู้\n${review.reflection}\n\nสิ่งสำคัญของสัปดาห์หน้า\n${review.intention}`,
                kind: 'note',
                area: 'ชีวิตส่วนตัว',
                goalId: '',
                updatedAt: review.savedAt,
              }
              return {
                ...current,
                review,
                notes: current.notes.some((item) => item.id === id)
                  ? current.notes.map((item) => (item.id === id ? note : item))
                  : [note, ...current.notes],
              }
            }, 'เก็บการทบทวนในคลังแล้ว')
            if (saved || !cloud.active) close()
          }}
        />
      )}
    </div>
  )
}
