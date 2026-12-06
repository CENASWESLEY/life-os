import { useCallback, useEffect, useRef, useState } from 'react'
import {
  CircleCheck,
  HardDrive,
  Cloud,
  Plus,
  Search,
  Menu,
  Moon,
  Pause,
  Play,
  Sparkles,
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
} from './lib/model'
import { dataSchema, demoData, emptyData, toggleTask } from './lib/model'
import { dateKey, formatDate, weekStart } from './lib/dates'
import { loadData, saveData, STORAGE_KEY } from './lib/storage'
import { clearPhotos } from './lib/photos'
import { clearJournalDrafts } from './lib/journal-drafts'
import { useCloudSync } from './lib/cloud/use-cloud-sync'
import { EntryEditor } from './components/editors'
import type { EditorTarget } from './components/editors'
import { ReviewDialog, SearchDialog, SettingsDialog } from './components/utilities'
import { HealthEditor } from './components/health'
import type { HealthTarget } from './components/health'
import { Station } from './components/station'
import { ProfilePhoto } from './components/profile'
import { useAppearanceVariables } from './components/appearance'
import { preferencePhotoIds } from './lib/appearance'
import { navigation, NavigationMenu, AmbientBackdrop } from './components/navigation'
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

type Overlay =
  | { type: 'edit'; target: EditorTarget; instant?: boolean }
  | { type: 'health'; target: HealthTarget }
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
    recoveryRef = useRef(loaded.recovery)
  const [page, setPage] = useState<Page>(initialPage),
    [overlay, setOverlay] = useState<Overlay>(null),
    [notice, setNotice] = useState('')
  const [today, setToday] = useState(dateKey)
  const appearanceVariables = useAppearanceVariables(data.preferences)
  const [journalDate, setJournalDate] = useState(dateKey)
  const [menuOpen, setMenuOpen] = useState(false),
    [menuInstant, setMenuInstant] = useState(false)
  const pageTitle = navigation.find((item) => item.id === page)!.label
  const notify = useCallback((message: string) => setNotice(message), [])
  const edit = useCallback(
    (target: EditorTarget, instant = false) => setOverlay({ type: 'edit', target, instant }),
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
    recoveryRef.current = local.recovery
    setStorageError(local.error)
  }, [close])
  const cloud = useCloudSync(acceptCloudData, changeCloudAccount)
  const { isActive: isCloudActive } = cloud
  const editHealth = useCallback(
    (target: HealthTarget) => setOverlay({ type: 'health', target }),
    [],
  )

  useEffect(() => {
    document.documentElement.dataset.theme = data.preferences.theme
    document.documentElement.dataset.motion = data.preferences.motion ? 'on' : 'off'
    document.documentElement.dataset.page = page
    document.documentElement.dataset.wallpaperMode = data.preferences.wallpaperMode
  }, [data.preferences.theme, data.preferences.motion, data.preferences.wallpaperMode, page])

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

  function update(transform: (current: LifeData) => LifeData, message: string, replace = false) {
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
    dataRef.current = next
    setData(next)
    if (recoveryRef.current && !replace) {
      notify('เปลี่ยนแปลงในหน้านี้แล้ว แต่ยังไม่ได้บันทึกทับข้อมูลเดิม กรุณาดูหน้าตั้งค่า')
      return false
    }
    try {
      saveData(next)
      recoveryRef.current = null
      setStorageError('')
      notify(message)
      return true
    } catch {
      setStorageError('บันทึกในเบราว์เซอร์ไม่สำเร็จ การเปลี่ยนแปลงอยู่ในหน้านี้ กรุณาส่งออกสำเนาในหน้าตั้งค่าก่อนปิด')
      notify('ยังบันทึกลงอุปกรณ์ไม่ได้ เปิดตั้งค่าเพื่อส่งออกข้อมูล')
      return false
    }
  }
  function navigate(next: Page) {
    setPage(next)
    location.hash = next
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  useEffect(() => {
    const hashChange = () => {
      if (location.hash !== '#main-content') setPage(initialPage())
    }
    window.addEventListener('hashchange', hashChange)
    const clock = setInterval(() => setToday(dateKey()), 30000)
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
        dataRef.current.journal.length >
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
    onWallpaperMode: () =>
      update(
        (current) => ({
          ...current,
          preferences: {
            ...current.preferences,
            wallpaperMode: current.preferences.wallpaperMode === 'royal' ? 'ambient' : 'royal',
            wallpaper: true,
          },
        }),
        'เปลี่ยนโหมดภาพรวมแล้ว',
      ),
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
      )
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
      )
    },
  }

  return (
    <div className="app-shell" data-page={page} style={appearanceVariables}>
      <AmbientBackdrop
        enabled={data.preferences.wallpaper}
        motion={data.preferences.motion}
        royal={page === 'overview' && data.preferences.wallpaperMode === 'royal'}
        matrix={page === 'tasks'}
      />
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
              className="icon-button motion-toggle"
              aria-label={data.preferences.motion ? 'หยุดการเคลื่อนไหว' : 'เปิดการเคลื่อนไหว'}
              aria-pressed={!data.preferences.motion}
              onClick={() =>
                update(
                  (current) => ({
                    ...current,
                    preferences: { ...current.preferences, motion: !current.preferences.motion },
                  }),
                  'ปรับการเคลื่อนไหวแล้ว',
                )
              }
            >
              {data.preferences.motion ? <Pause size={18} /> : <Play size={18} />}
            </button>
            <button
              className="icon-button aurora-toggle"
              aria-label="ใช้ธีมออโรรา"
              title="ธีมออโรรา · มิ้นต์ พีช ม่วง"
              aria-pressed={data.preferences.theme === 'aurora'}
              onClick={() =>
                update(
                  (current) => ({
                    ...current,
                    preferences: {
                      ...current.preferences,
                      theme: 'aurora',
                    },
                  }),
                  'ใช้ธีมออโรราแล้ว',
                )
              }
            >
              <Sparkles size={19} />
            </button>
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
        <footer className="app-footer">
          <button
            className="cloud-status"
            onClick={() => setOverlay({ type: 'settings' })}
            aria-label={`สถานะข้อมูล: ${cloud.label}`}
          >
            {cloud.active ? <Cloud size={14} /> : <HardDrive size={14} />}
            <span>
              {!cloud.active && storageError
                ? 'มีการเปลี่ยนแปลงที่ยังไม่ได้บันทึก'
                : cloud.active
                  ? cloud.label
                  : 'บันทึกอัตโนมัติในเบราว์เซอร์นี้'}
            </span>
          </button>
          <button onClick={() => setOverlay({ type: 'settings' })}>สำรองข้อมูล</button>
        </footer>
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
          key={`${overlay.target.kind}-${overlay.target.id || 'new'}`}
          target={overlay.target}
          instant={overlay.instant}
          data={data}
          onSave={saveEntry}
          onDelete={deleteEntry}
          onClose={close}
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
          key={overlay.target.id || overlay.target.kind}
          target={overlay.target}
          data={data}
          today={today}
          onSave={saveHealth}
          onDelete={deleteHealth}
          onClose={close}
        />
      )}
      {overlay?.type === 'settings' && (
        <SettingsDialog
          cloud={cloud}
          data={data}
          storageError={cloud.active ? '' : storageError}
          recovery={cloud.active ? null : recoveryRef.current}
          onClose={close}
          onNotify={notify}
          onPreferences={(patch) =>
            update(
              (current) => ({ ...current, preferences: { ...current.preferences, ...patch } }),
              'บันทึกการตั้งค่าแล้ว',
            )
          }
          onReplace={(next) => update(() => next, 'นำเข้าข้อมูลสำเร็จแล้ว', true)}
          onReset={() => {
            const saved = update(
              (current) => ({ ...emptyData(), preferences: current.preferences }),
              'เริ่มพื้นที่ใหม่แล้ว',
              true,
            )
            if (saved && !cloud.active)
              void clearPhotos(preferencePhotoIds(dataRef.current.preferences)).catch(() =>
                notify('ล้างข้อความแล้ว แต่ล้างที่เก็บรูปไม่สำเร็จ กรุณาลองใหม่จากหน้าตั้งค่า'),
              )
            if (saved) {
              try {
                clearJournalDrafts()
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
