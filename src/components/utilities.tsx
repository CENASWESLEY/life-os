import type { SavePreferences } from '../lib/preference-revisions'
import { FormPages, PagedList, Panel, ViewTabs } from './paging'
import { useDeferredValue, useEffect, useRef, useState } from 'react'
import {
  BookOpen,
  CalendarDays,
  CircleCheck,
  Download,
  FileText,
  Flag,
  Search,
  Upload,
} from 'lucide-react'
import type { LifeData } from '../lib/model'
import type { EditorTarget } from './editors'
import { addDays, dateKey, formatDate, weekStart } from '../lib/dates'
import { downloadFile } from '../lib/storage'
import { makeBackup, photoScope, readBackup, restorePhotos } from '../lib/photos'
import type { Backup } from '../lib/photos'
import { Button, EmptyState, Modal, TaskRow } from './ui'
import { CloudSettings } from './cloud-settings'
import { ProfileSettings } from './profile'
import { AppearanceSettings } from './appearance'
import type { CloudSync } from '../lib/cloud/use-cloud-sync'

/** Search stored records and open their corresponding editor or journal date. */
export function SearchDialog({
  data,
  onClose,
  onOpen,
  onJournal,
}: {
  data: LifeData
  onClose: () => void
  onOpen: (target: EditorTarget) => void
  onJournal: (date: string) => void
}) {
  const [query, setQuery] = useState(''),
    deferred = useDeferredValue(query.trim().toLocaleLowerCase())
  const entries = [
    ...data.journal.map((entry) => ({
      id: entry.date,
      title: entry.title || formatDate(entry.date),
      text: `${entry.body} ${entry.highlight}`,
      kind: 'journal' as const,
      label: `สมุดบันทึก · ${formatDate(entry.date)}`,
      icon: BookOpen,
    })),
    ...data.tasks.map((task) => ({
      id: task.id,
      title: task.title,
      text: task.description,
      kind: 'task' as const,
      label: task.done ? 'งาน · เสร็จแล้ว' : 'งาน',
      icon: CircleCheck,
    })),
    ...data.events.map((event) => ({
      id: event.id,
      title: event.title,
      text: event.description,
      kind: 'event' as const,
      label: `นัดหมาย · ${formatDate(event.date)}`,
      icon: CalendarDays,
    })),
    ...data.goals.map((goal) => ({
      id: goal.id,
      title: goal.title,
      text: goal.description,
      kind: 'goal' as const,
      label: 'เป้าหมาย',
      icon: Flag,
    })),
    ...data.notes.map((note) => ({
      id: note.id,
      title: note.title,
      text: note.body,
      kind: 'note' as const,
      label: 'บันทึก',
      icon: FileText,
    })),
  ]
    .filter(
      (entry) => deferred && `${entry.title} ${entry.text}`.toLocaleLowerCase().includes(deferred),
    )
    .slice(0, 40)
  return (
    <Modal title="ค้นหาสิ่งที่เก็บไว้" onClose={onClose}>
      <label className="global-search">
        <Search size={19} />
        <input
          autoFocus
          type="search"
          placeholder="งาน นัดหมาย เป้าหมาย หรือบันทึก…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="ค้นหาทั้งระบบ"
        />
      </label>
      <div className="search-results">
        <PagedList
          items={entries}
          rowHeight={72}
          label="ผลการค้นหา"
          render={(entry) => (
            <button
              className="search-result"
              key={entry.kind + '-' + entry.id}
              onClick={() =>
                entry.kind === 'journal'
                  ? onJournal(entry.id)
                  : onOpen({ kind: entry.kind, id: entry.id })
              }
            >
              <entry.icon size={19} />
              <span>
                <strong>{entry.title}</strong>
                <small>{entry.label}</small>
              </span>
            </button>
          )}
          empty={
            <EmptyState
              title={deferred ? 'ยังไม่พบสิ่งที่ค้นหา' : 'นึกออกแค่คำเดียวก็หาได้'}
              description={deferred ? 'ลองใช้คำอื่น' : 'ค้นจากทุกส่วนในพื้นที่ของคุณ'}
            />
          }
        />
      </div>
    </Modal>
  )
}

/** Coordinate preferences, backups, recovery, import and optional Cloud controls. */
export function SettingsDialog({
  cloud,
  data,
  storageError,
  recovery,
  onReplace,
  onReset,
  onClose,
  onNotify,
  onPreferences,
}: {
  cloud: CloudSync
  data: LifeData
  storageError: string
  recovery: string | null
  onReplace: (data: LifeData) => boolean | void
  onReset: () => void
  onClose: () => void
  onNotify: (message: string) => void
  onPreferences: SavePreferences
}) {
  const fileRef = useRef<HTMLInputElement>(null),
    [incoming, setIncoming] = useState<Backup | null>(null),
    [error, setError] = useState('')
  const count = (next: LifeData) =>
    next.tasks.length +
    next.events.length +
    next.goals.length +
    next.notes.length +
    next.workouts.length +
    next.meals.length +
    next.journal.length +
    next.annualReviews.length
  const [resetReady, setResetReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  async function readFile(file?: File) {
    setError('')
    setIncoming(null)
    if (!file) return
    if (file.size > 50 * 1024 * 1024) {
      setError('ไฟล์ใหญ่เกิน 50 MB กรุณาเลือกไฟล์สำรอง Life OS ที่เล็กกว่า')
      return
    }
    try {
      const next = readBackup(await file.text())
      setIncoming(next)
    } catch {
      setError('ไฟล์นี้ไม่ใช่ข้อมูลสำรอง Life OS ที่รองรับ หรือมีข้อมูลไม่ครบ ข้อมูลปัจจุบันยังอยู่เหมือนเดิม')
    }
    if (fileRef.current) fileRef.current.value = ''
  }
  return (
    <Modal title="พื้นที่และข้อมูลของคุณ" onClose={onClose} wide>
      <div className="settings-list" role="region" aria-label="รายการตั้งค่า" tabIndex={0}>
        <CloudSettings cloud={cloud} />
        <ProfileSettings preferences={data.preferences} onSave={onPreferences} />
        <AppearanceSettings preferences={data.preferences} onSave={onPreferences} />
        <section data-page-label="หน้าตา" className="settings-section">
          <h3>หน้าตาและบรรยากาศ</h3>
          <p>ธีมและบรรยากาศของพื้นที่ส่วนตัว</p>
          <div className="button-row">
            <Button
              variant={data.preferences.theme === 'ivory' ? 'primary' : 'secondary'}
              aria-pressed={data.preferences.theme === 'ivory'}
              onClick={() => onPreferences({ theme: 'ivory' })}
            >
              งาช้าง
            </Button>
            <Button
              variant={data.preferences.theme === 'gold' ? 'primary' : 'secondary'}
              aria-pressed={data.preferences.theme === 'gold'}
              onClick={() => onPreferences({ theme: 'gold' })}
            >
              ดำทอง
            </Button>
            <Button
              variant={data.preferences.theme === 'aurora' ? 'primary' : 'secondary'}
              aria-pressed={data.preferences.theme === 'aurora'}
              onClick={() => onPreferences({ theme: 'aurora' })}
            >
              <span className="aurora-swatch" aria-hidden="true" />
              ออโรรา
            </Button>
          </div>
          <label className="preference-check">
            <input
              type="checkbox"
              checked={data.preferences.wallpaper}
              onChange={(event) => onPreferences({ wallpaper: event.target.checked })}
            />
            พื้นหลังไล่เฉด
          </label>
          <label className="preference-check">
            <input
              type="checkbox"
              checked={data.preferences.motion}
              onChange={(event) => onPreferences({ motion: event.target.checked })}
            />
            การเคลื่อนไหวเบา ๆ
          </label>
        </section>
        <section data-page-label="ข้อมูล" className="settings-section">
          <h3>{cloud.active ? 'ข้อมูล Cloud ของคุณ' : 'บันทึกในเบราว์เซอร์นี้'}</h3>
          <p>
            {cloud.active
              ? 'รายการจะซิงก์กับ Cloud เมื่อเชื่อมต่อได้ คุณยังส่งออกสำเนา JSON ได้เสมอ'
              : 'ข้อมูลอยู่บนอุปกรณ์และเบราว์เซอร์ที่กำลังใช้งาน ควรส่งออกสำเนาเป็นระยะและก่อนล้างข้อมูลเบราว์เซอร์'}
          </p>
          <div className="data-counts">
            <span>{data.tasks.length} งาน</span>
            <span>{data.events.length} นัดหมาย</span>
            <span>{data.goals.length} เป้าหมาย</span>
            <span>{data.notes.length} บันทึก</span>
            <span>{data.workouts.length} กิจกรรม</span>
            <span>{data.meals.length} อาหาร</span>
            <span>{data.journal.length} บันทึกรายวัน</span>
          </div>
        </section>
        {storageError && (
          <p className="form-error" role="alert">
            {storageError}
          </p>
        )}
        {recovery && (
          <section data-page-label="กู้คืน" className="settings-section">
            <h3>สำเนาข้อมูลที่อ่านไม่ได้</h3>
            <p>ดาวน์โหลดต้นฉบับไว้ก่อน ข้อมูลนี้จะไม่ถูกเขียนทับจนกว่าจะนำเข้าไฟล์สำรองที่ถูกต้อง</p>
            <Button
              onClick={() =>
                downloadFile(`life-os-recovery-${dateKey()}.txt`, recovery, 'text/plain')
              }
            >
              <Download size={17} />
              ดาวน์โหลดต้นฉบับ
            </Button>
          </section>
        )}
        <section data-page-label="สำรอง" className="settings-section">
          <h3>สำรองข้อมูล</h3>
          <p>
            ไฟล์ JSON รวมโปรไฟล์ สมุดบันทึกรายวัน งาน นัดหมาย เป้าหมาย โน้ต การออกกำลังกาย อาหาร และรูปที่แนบไว้
            {cloud.active
              ? 'ระบบจะดาวน์โหลดรูปจาก Cloud เพื่อรวมในไฟล์สำรองด้วย'
              : 'รูปโปรไฟล์และอาหารเก็บในอุปกรณ์นี้ด้วย IndexedDB'}
          </p>
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              setError('')
              try {
                downloadFile(`life-os-${dateKey()}.json`, await makeBackup(data))
                onNotify('ส่งออกข้อมูลพร้อมรูปแล้ว')
              } catch (error) {
                setError(error instanceof Error ? error.message : 'ส่งออกไม่สำเร็จ')
              } finally {
                setBusy(false)
              }
            }}
          >
            <Download size={17} />
            ส่งออกข้อมูล
          </Button>
        </section>
        <section data-page-label="นำเข้า" className="settings-section">
          <h3>นำเข้าจากสำเนา</h3>
          <p>ตรวจไฟล์ก่อนนำเข้า จากนั้นเลือกยืนยันเพื่อแทนที่ข้อมูลในพื้นที่นี้</p>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="sr-only"
            aria-label="เลือกไฟล์สำรอง Life OS"
            onChange={(event) => void readFile(event.target.files?.[0])}
          />
          <Button onClick={() => fileRef.current?.click()}>
            <Upload size={17} />
            เลือกไฟล์สำรอง
          </Button>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {incoming && (
            <div className="import-confirmation">
              <h4>
                พร้อมนำเข้า {count(incoming.data)} รายการ และ {incoming.photos.length} รูป
              </h4>
              <p>การนำเข้าจะแทนที่ข้อมูลปัจจุบัน {count(data)} รายการ ส่งออกสำเนาปัจจุบันก่อนหากยังต้องการเก็บไว้</p>
              <div className="button-row">
                <Button
                  variant="primary"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true)
                    setError('')
                    const scope = photoScope()
                    try {
                      await restorePhotos(incoming)
                      if (!mounted.current || scope !== photoScope()) return
                      if (onReplace(incoming.data) === false) return
                      setIncoming(null)
                    } catch {
                      setError('นำเข้ารูปไม่สำเร็จ กรุณาตรวจพื้นที่เก็บข้อมูลแล้วลองใหม่ ข้อมูลข้อความเดิมยังอยู่')
                    } finally {
                      setBusy(false)
                    }
                  }}
                >
                  ยืนยันแทนที่ข้อมูล
                </Button>
                <Button disabled={busy} onClick={() => setIncoming(null)}>
                  ยกเลิก
                </Button>
              </div>
            </div>
          )}
        </section>
        {(count(data) > 0 || recovery) && (
          <section data-page-label="เริ่มใหม่" className="settings-section">
            <h3>เริ่มพื้นที่ใหม่</h3>
            <p>ใช้เมื่อต้องการลบข้อมูลตัวอย่างหรือเริ่มใหม่ ส่งออกสำเนาก่อนหากต้องการเก็บข้อมูลเดิม</p>
            {resetReady ? (
              <div className="import-confirmation">
                <p>
                  งาน นัดหมาย เป้าหมาย บันทึก และการทบทวนทั้งหมดจะถูกลบจากพื้นที่นี้ หากไม่มีไฟล์สำรองจะกู้กลับไม่ได้
                </p>
                <div className="button-row">
                  <Button
                    variant="danger"
                    onClick={() => {
                      onReset()
                      setResetReady(false)
                    }}
                  >
                    ยืนยันล้างข้อมูลทั้งหมด
                  </Button>
                  <Button onClick={() => setResetReady(false)}>เก็บข้อมูลไว้</Button>
                </div>
              </div>
            ) : (
              <Button onClick={() => setResetReady(true)}>เริ่มพื้นที่ใหม่</Button>
            )}
          </section>
        )}
        <div className="settings-footnote">
          Life OS · เวอร์ชัน 0.2
          <br />
          ปฏิทินภายในแอป ยังไม่เชื่อม Google Calendar
        </div>
      </div>
    </Modal>
  )
}

/** Edit the weekly reflection without inventing completed work or goal progress. */
export function ReviewDialog({
  data,
  today,
  onSave,
  onToggle,
  onEdit,
  onClose,
}: {
  data: LifeData
  today: string
  onSave: (review: LifeData['review']) => void
  onToggle: (id: string) => void
  onEdit: (target: EditorTarget) => void
  onClose: () => void
}) {
  const [reflection, setReflection] = useState(data.review.reflection),
    [intention, setIntention] = useState(data.review.intention),
    [tab, setTab] = useState('summary')
  const start = weekStart(today),
    end = addDays(start, 7)
  const inbox = data.tasks.filter((task) => !task.done && task.quadrant === 'inbox'),
    overdue = data.tasks.filter((task) => !task.done && task.dueDate && task.dueDate < today)
  const completed = data.tasks.filter(
    (task) =>
      task.done &&
      task.completedAt &&
      dateKey(new Date(task.completedAt)) >= start &&
      dateKey(new Date(task.completedAt)) < end,
  )
  return (
    <Modal title="ทบทวนสัปดาห์ของคุณ" onClose={onClose} wide>
      <div className="review-fixed-layout">
        <p className="review-fixed-date">
          {formatDate(start)} –{' '}
          {formatDate(addDays(end, -1), { day: 'numeric', month: 'short', year: 'numeric' })}
        </p>
        <ViewTabs
          value={tab}
          options={[
            { value: 'summary', label: 'ภาพรวม' },
            { value: 'inbox', label: `Inbox (${inbox.length})` },
            { value: 'overdue', label: `เลยกำหนด (${overdue.length})` },
            { value: 'write', label: 'เขียนบันทึก' },
          ]}
          onChange={setTab}
          label="ส่วนของการทบทวน"
        />
        {tab === 'summary' ? (
          <div className="review-fixed-summary">
            <div>
              <strong>{completed.length}</strong>
              <span>งานเสร็จในสัปดาห์นี้</span>
            </div>
            <div>
              <strong>{inbox.length}</strong>
              <span>งานรอจัดประเภท</span>
            </div>
            <div>
              <strong>{overdue.length}</strong>
              <span>งานเลยกำหนด</span>
            </div>
            <p>มองสิ่งที่เกิดขึ้น แล้วเลือกก้าวถัดไปในจังหวะของคุณ</p>
            <Button variant="primary" onClick={() => setTab('write')}>
              <BookOpen size={17} />
              เขียนการทบทวน
            </Button>
          </div>
        ) : tab === 'write' ? (
          <FormPages
            onSubmit={(event) => {
              event.preventDefault()
              onSave({ reflection, intention, savedAt: new Date().toISOString() })
            }}
          >
            <label className="field">
              <span>สัปดาห์นี้มีอะไรที่ดี และอยากปรับอะไร</span>
              <textarea
                rows={4}
                value={reflection}
                maxLength={50000}
                onChange={(event) => setReflection(event.target.value)}
                placeholder="บันทึกสิ่งที่ได้เรียนรู้…"
              />
            </label>
            <label className="field">
              <span>สิ่งสำคัญของสัปดาห์หน้า</span>
              <textarea
                rows={3}
                value={intention}
                maxLength={50000}
                onChange={(event) => setIntention(event.target.value)}
                placeholder="อยากให้เวลากับอะไรเป็นพิเศษ…"
              />
            </label>
            <div className="editor-save">
              <Button type="submit" variant="primary">
                <BookOpen size={17} />
                เก็บบันทึกการทบทวน
              </Button>
            </div>
          </FormPages>
        ) : (
          <Panel title={tab === 'inbox' ? 'เคลียร์ Inbox' : 'ทบทวนงานเลยกำหนด'}>
            <PagedList
              items={tab === 'inbox' ? inbox : overdue}
              rowHeight={76}
              label="งานทบทวน"
              render={(task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  today={today}
                  onToggle={onToggle}
                  onEdit={(id) => onEdit({ kind: 'task', id })}
                />
              )}
            />
          </Panel>
        )}
      </div>
    </Modal>
  )
}
