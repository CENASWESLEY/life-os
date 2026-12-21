import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  Feather,
  Save,
  Search,
  Trash2,
} from 'lucide-react'
import type { AnnualReview, JournalEntry, LifeData } from '../lib/model'
import { journalSchema } from '../lib/model'
import { addDays, addMonths, formatDate, monthDates } from '../lib/dates'
import { moods, newJournal, summarizeJournal } from '../lib/journal'
import { persistentPhotos, photoScope } from '../lib/photos'
import { downloadFile } from '../lib/storage'
import { Button } from './ui'
import { ViewTabs } from './paging'
import { journalBookHTML } from '../lib/journal-book'
import { readDraft, removeDraft, writeDraft } from '../lib/journal-drafts'
import { zodiacArtwork, zodiacForDate, zodiacVolumes } from '../lib/zodiac'
import { ZodiacFrame } from './zodiac-frame'
import type { CSSProperties } from 'react'
import { BackgroundPicture } from './appearance'
import { GildedBorder } from './gilded-border'
import { AnnualReviewEditor } from './annual-review'
import { useCalendarDate } from '../hooks/use-calendar-date'

/** Coordinate daily writing, annual intentions, device-scoped drafts and monthly/yearly journal books. */
export function DailyJournal({
  data,
  today,
  initialDate,
  onSave,
  onDelete,
  onSaveAnnualReview,
}: {
  data: LifeData
  today: string
  initialDate: string
  onSave: (entry: JournalEntry, expectedUpdatedAt: string) => boolean
  onDelete: (entry: JournalEntry) => boolean
  onSaveAnnualReview: (entry: AnnualReview, expectedUpdatedAt: string) => boolean
}) {
  const [view, setView] = useState('daily')
  const [date, setDate] = useCalendarDate(today, initialDate || today)
  const [readingDate, setReadingDate] = useState('')
  const [yearBook, setYearBook] = useState(false)
  const [query, setQuery] = useState('')
  const [summaryOpen, setSummaryOpen] = useState(false)
  const layout = useRef<HTMLDivElement>(null)
  const reader = useRef<HTMLElement>(null)
  useEffect(() => {
    layout.current?.scrollTo({ top: 0, behavior: 'instant' })
  }, [view, date, yearBook])
  const yearly = view === 'yearly' || view === 'review'
  const period = yearly ? date.slice(0, 4) : date.slice(0, 7)
  const annualReview = yearly
    ? data.annualReviews.find((review) => review.year === Number(date.slice(0, 4)))
    : undefined
  const summary = summarizeJournal(data.journal, period)
  const filtered = summary.pages.filter((entry) =>
    `${entry.title} ${entry.body} ${entry.highlight}`
      .toLocaleLowerCase()
      .includes(query.trim().toLocaleLowerCase()),
  )
  const found = filtered.findIndex((entry) => entry.date === readingDate)
  const index = found >= 0 ? found : Math.max(0, filtered.length - 1)
  const entry = filtered[index]
  const volume = zodiacForDate(date)
  const readingVolume = zodiacForDate(entry?.date || date)
  const backdropSign = view === 'daily' ? volume.id : readingVolume.id
  useEffect(() => {
    document.documentElement.style.setProperty(
      '--journal-backdrop',
      `url("${zodiacArtwork(backdropSign)}")`,
    )
    return () => {
      document.documentElement.style.removeProperty('--journal-backdrop')
    }
  }, [backdropSign])
  useLayoutEffect(() => {
    if (
      !readingDate ||
      !matchMedia('(max-width: 800px)').matches ||
      !reader.current ||
      !layout.current
    )
      return
    const container = layout.current
    const top =
      container.scrollTop +
      reader.current.getBoundingClientRect().top -
      container.getBoundingClientRect().top
    container.scrollTo({ top, behavior: 'instant' })
  }, [entry?.id, readingDate])
  function openDay(day: string) {
    setDate(day)
    setView('daily')
    setQuery('')
  }
  function shift(direction: number) {
    setDate(
      view === 'daily' ? addDays(date, direction) : addMonths(date, direction * (yearly ? 12 : 1)),
    )
    setReadingDate('')
    setQuery('')
  }
  const periodLabel =
    view === 'daily'
      ? formatDate(date, { day: 'numeric', month: 'long', year: 'numeric' })
      : view === 'monthly'
        ? formatDate(date, { month: 'long', year: 'numeric' })
        : date.slice(0, 4)
  return (
    <div className="daily-journal zodiac-edition" data-view={view} data-sign={volume.id}>
      <div className="diary-toolbar">
        <ViewTabs
          label="มุมมองสมุดบันทึก"
          value={view}
          onChange={(next) => {
            setView(next)
            setQuery('')
            setYearBook(false)
          }}
          options={[
            { value: 'daily', label: 'รายวัน' },
            { value: 'monthly', label: 'รายเดือน' },
            { value: 'yearly', label: 'รายปี' },
            { value: 'review', label: 'ทบทวนปี' },
          ]}
        />
        <div className="diary-period">
          <button
            className="icon-button"
            aria-label="ช่วงก่อนหน้า"
            onClick={() => shift(-1)}
            disabled={date.slice(0, 4) === '1900'}
          >
            <ChevronLeft size={18} />
          </button>
          <label>
            <span className="sr-only">
              {view === 'daily' ? 'วันที่บันทึก' : view === 'monthly' ? 'เดือนของสมุด' : 'ปีของสมุด'}
            </span>
            {yearly ? (
              <input
                key={date.slice(0, 4)}
                type="number"
                min="1900"
                max="9999"
                defaultValue={Number(date.slice(0, 4))}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.currentTarget.blur()
                }}
                onBlur={(event) => {
                  const year = Number(event.target.value)
                  if (Number.isInteger(year) && year >= 1900 && year <= 9999) {
                    setDate(`${year}-01-01`)
                    setQuery('')
                  } else event.target.value = date.slice(0, 4)
                }}
              />
            ) : (
              <input
                type={view === 'daily' ? 'date' : 'month'}
                min={view === 'daily' ? '1900-01-01' : '1900-01'}
                max={view === 'daily' ? '9999-12-31' : '9999-12'}
                value={view === 'daily' ? date : date.slice(0, 7)}
                onChange={(event) => {
                  if (event.target.validity.valid && event.target.value) {
                    setDate(view === 'daily' ? event.target.value : `${event.target.value}-01`)
                    setQuery('')
                  }
                }}
              />
            )}
          </label>
          <button
            className="icon-button"
            aria-label="ช่วงถัดไป"
            onClick={() => shift(1)}
            disabled={date.slice(0, 4) === '9999'}
          >
            <ChevronRight size={18} />
          </button>
          <Button variant="quiet" onClick={() => openDay(today)}>
            วันนี้
          </Button>
        </div>
      </div>
      <div className="diary-layout" ref={layout}>
        <aside className="diary-index" data-expanded={summaryOpen}>
          <div className="diary-index-title">
            <BookOpen size={23} />
            <h2>{periodLabel}</h2>
            <p>{data.preferences.profileName}</p>
          </div>
          <button
            type="button"
            className="diary-summary-toggle"
            aria-expanded={summaryOpen}
            aria-controls="diary-summary-details"
            onClick={() => setSummaryOpen(!summaryOpen)}
          >
            <span>สรุปและอารมณ์ · {summary.pages.length} วันที่บันทึก</span>
            <ChevronRight size={16} />
          </button>
          {view === 'daily' && (
            <div className="diary-calendar">
              <div className="diary-calendar-heading">
                <button
                  className="icon-button"
                  aria-label="เดือนก่อนหน้า"
                  onClick={() => setDate(addMonths(date, -1))}
                >
                  <ChevronLeft size={16} />
                </button>
                <strong>{formatDate(date, { month: 'long' })}</strong>
                <button
                  className="icon-button"
                  aria-label="เดือนถัดไป"
                  onClick={() => setDate(addMonths(date, 1))}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
              <div className="diary-calendar-grid">
                {['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'].map((day) => (
                  <span key={day}>{day}</span>
                ))}
                {monthDates(date).map((day) => (
                  <button
                    key={day}
                    aria-label={`เปิดบันทึก ${day}`}
                    aria-pressed={day === date}
                    data-outside={day.slice(0, 7) !== date.slice(0, 7)}
                    data-recorded={data.journal.some((row) => row.date === day)}
                    onClick={() => openDay(day)}
                  >
                    <span>{Number(day.slice(-2))}</span>
                    <i />
                  </button>
                ))}
              </div>
              <small>จุดใต้วันที่ = มีบันทึกแล้ว</small>
            </div>
          )}
          <div className="diary-index-body" id="diary-summary-details">
            <dl className="diary-stats">
              <div>
                <dt>วันที่เก็บไว้</dt>
                <dd>
                  {summary.pages.length}
                  <small> วัน</small>
                </dd>
              </div>
              <div>
                <dt>เขียนต่อเนื่องสูงสุด</dt>
                <dd>
                  {summary.longestStreak}
                  <small> วัน</small>
                </dd>
              </div>
            </dl>
            <section className="diary-moods">
              <h3>อารมณ์ที่บันทึกไว้</h3>
              {summary.recordedMoods ? (
                summary.distribution.map((mood) => (
                  <div className="diary-mood-row" key={mood.id}>
                    <span>{mood.label}</span>
                    <div>
                      <i
                        data-mood={mood.id}
                        style={{ width: `${(100 * mood.count) / summary.recordedMoods}%` }}
                      />
                    </div>
                    <span>{mood.count}</span>
                  </div>
                ))
              ) : (
                <p>เลือกอารมณ์ในแต่ละวัน แล้วกลับมาดูจังหวะของตัวเอง</p>
              )}
              <small>นับเฉพาะวันที่คุณเลือกอารมณ์</small>
            </section>
            {view !== 'daily' && (
              <Button
                onClick={() =>
                  downloadFile(
                    `life-os-journal-${period}.html`,
                    journalBookHTML(
                      data.preferences.profileName,
                      periodLabel,
                      summary.pages,
                      annualReview,
                    ),
                    'text/html;charset=utf-8',
                  )
                }
                disabled={!summary.pages.length && !annualReview}
              >
                <Download size={16} />
                ดาวน์โหลดเล่มนี้
              </Button>
            )}
          </div>
        </aside>
        {view === 'daily' ? (
          <JournalEditor
            key={`${photoScope()}:${date}`}
            date={date}
            entry={data.journal.find((row) => row.date === date)}
            onSave={onSave}
            onDelete={onDelete}
            preferences={data.preferences}
          />
        ) : view === 'review' ? (
          <AnnualReviewEditor
            key={`${photoScope()}:${date.slice(0, 4)}`}
            year={Number(date.slice(0, 4))}
            entry={annualReview}
            onSave={onSaveAnnualReview}
          />
        ) : view === 'yearly' && !yearBook ? (
          <section className="diary-shelf-panel">
            <div className="diary-section-heading">
              <div>
                <h2>สิบสองบทของปี {date.slice(0, 4)}</h2>
                <p>แต่ละเดือนเป็นหนึ่งเล่ม แต่ละวันเป็นหนึ่งหน้า</p>
              </div>
              <Button onClick={() => setView('review')}>เขียนรีวิวปีนี้</Button>
              <Button
                disabled={!summary.pages.length}
                onClick={() => {
                  setYearBook(true)
                  setQuery('')
                }}
              >
                <BookOpen size={16} />
                เปิดอ่านทั้งปี
              </Button>
            </div>
            <div className="diary-shelf">
              {zodiacVolumes.map((sign, month) => {
                const first = `${date.slice(0, 4)}-${String(month + 1).padStart(2, '0')}-01`
                const count = data.journal.filter((row) =>
                  row.date.startsWith(first.slice(0, 7)),
                ).length
                return (
                  <button
                    className="diary-cover zodiac-cover"
                    key={first}
                    data-sign={sign.id}
                    style={{ '--cover-ground': sign.ground } as CSSProperties}
                    aria-label={`เปิดสมุด ${formatDate(first, { month: 'long', year: 'numeric' })} ราศี${sign.name}`}
                    onClick={() => {
                      setDate(first)
                      setView('monthly')
                      setReadingDate('')
                      setQuery('')
                    }}
                  >
                    <BackgroundPicture
                      className="zodiac-cover-art"
                      preferences={data.preferences}
                      slot={`zodiac-${sign.id}`}
                      fallback={zodiacArtwork(sign.id)}
                    />
                    <span className="zodiac-spine" aria-hidden="true" />
                    <ZodiacFrame />
                    <GildedBorder />
                    <span className="zodiac-cover-copy">
                      <strong>{formatDate(first, { month: 'long' })}</strong>
                      <span>ราศี{sign.name}</span>
                      <small>{sign.english}</small>
                    </span>
                    <span className="zodiac-cover-footer">
                      <span>{count ? `${count} วันที่บันทึกไว้` : 'ยังไม่มีบันทึก'}</span>
                      <small>{date.slice(0, 4)}</small>
                    </span>
                  </button>
                )
              })}
            </div>
            <p className="diary-shelf-caption">เรื่องราวธรรมดาของวันนี้ อาจเป็นหน้าที่คุณอยากกลับมาอ่าน</p>
          </section>
        ) : (
          <section className="diary-book-panel" data-sign={readingVolume.id}>
            <div className="diary-section-heading diary-volume-heading">
              <BackgroundPicture
                className="diary-chapter-art"
                preferences={data.preferences}
                slot={`zodiac-${readingVolume.id}`}
                fallback={zodiacArtwork(readingVolume.id)}
              />
              <div>
                <h2>
                  {view === 'yearly'
                    ? `เรื่องราวของปี ${period}`
                    : formatDate(date, { month: 'long', year: 'numeric' })}
                </h2>
                <p>
                  ราศี{readingVolume.name} · {readingVolume.english}
                </p>
              </div>
              <label className="diary-search">
                <Search size={16} />
                <input
                  aria-label="ค้นในเล่มนี้"
                  type="search"
                  placeholder="ค้นในเล่มนี้…"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
              {view === 'yearly' && (
                <Button variant="quiet" onClick={() => setYearBook(false)}>
                  ชั้นหนังสือ
                </Button>
              )}
            </div>
            {entry ? (
              <div className="diary-book">
                <div className="diary-contents">
                  <h3>สารบัญ</h3>
                  <p>
                    {filtered.length} วันที่เก็บไว้{query && ' · ผลการค้นหา'}
                  </p>
                  <nav aria-label="สารบัญบันทึก">
                    {filtered.map((page, pageIndex) => (
                      <button
                        aria-current={page.date === entry.date ? 'page' : undefined}
                        key={page.id}
                        onClick={() => setReadingDate(page.date)}
                      >
                        <time>{formatDate(page.date)}</time>
                        <strong>{page.title || 'วันหนึ่งในชีวิต'}</strong>
                        <span>{String(pageIndex + 1).padStart(2, '0')}</span>
                      </button>
                    ))}
                  </nav>
                </div>
                <article ref={reader} className="diary-reading-page" aria-label="หน้าหนังสือ">
                  <div className="diary-reading-scroll" key={entry.id}>
                    <time>
                      {formatDate(entry.date, {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}
                    </time>
                    <h2>{entry.title || 'วันหนึ่งในชีวิต'}</h2>
                    {entry.mood && (
                      <span className="diary-mood-chip" data-mood={entry.mood}>
                        {moods.find((mood) => mood.id === entry.mood)?.label}
                      </span>
                    )}
                    {entry.highlight && (
                      <blockquote>
                        <span>เรื่องสำคัญของวัน</span>
                        {entry.highlight}
                      </blockquote>
                    )}
                    <div className="diary-prose">{entry.body || 'วันนี้เก็บไว้ด้วยอารมณ์หรือเรื่องสำคัญ'}</div>
                    <Button variant="quiet" onClick={() => openDay(entry.date)}>
                      <Feather size={15} />
                      แก้ไขหน้านี้
                    </Button>
                  </div>
                  <div className="diary-page-turn">
                    <button
                      className="icon-button"
                      aria-label="หน้าบันทึกก่อนหน้า"
                      disabled={!index}
                      onClick={() => setReadingDate(filtered[index - 1].date)}
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <span aria-live="polite">
                      หน้า {index + 1} / {filtered.length}
                    </span>
                    <button
                      className="icon-button"
                      aria-label="หน้าบันทึกถัดไป"
                      disabled={index === filtered.length - 1}
                      onClick={() => setReadingDate(filtered[index + 1].date)}
                    >
                      <ChevronRight size={18} />
                    </button>
                  </div>
                </article>
              </div>
            ) : (
              <div className="diary-empty">
                <BookOpen size={38} />
                <h3>{query ? 'ไม่มีหน้าที่ตรงกับคำค้น' : 'เล่มนี้ยังรอเรื่องราวของคุณ'}</h3>
                <p>
                  {query
                    ? 'ลองค้นด้วยคำอื่น หรือเคลียร์คำค้นเพื่ออ่านทั้งเล่ม'
                    : 'เริ่มจากเรื่องเล็ก ๆ ที่อยากเก็บไว้ แล้วค่อยกลับมาอ่านด้วยกัน'}
                </p>
                {!query && (
                  <Button onClick={() => openDay(date)}>
                    <Feather size={16} />
                    เขียนวันแรกของเล่ม
                  </Button>
                )}
              </div>
            )}
            {!query && summary.highlights.length > 0 && (
              <details className="diary-highlights">
                <summary>เรื่องสำคัญในเล่ม · {summary.highlights.length} วัน</summary>
                <div>
                  {summary.highlights.map((page) => (
                    <button key={page.id} onClick={() => setReadingDate(page.date)}>
                      <time>{formatDate(page.date)}</time>
                      <span>{page.highlight}</span>
                    </button>
                  ))}
                </div>
              </details>
            )}
          </section>
        )}
      </div>
    </div>
  )
}

function JournalEditor({
  date,
  entry,
  onSave,
  onDelete,
  preferences,
}: {
  date: string
  entry?: JournalEntry
  onSave: (entry: JournalEntry, expectedUpdatedAt: string) => boolean
  onDelete: (entry: JournalEntry) => boolean
  preferences: LifeData['preferences']
}) {
  const volume = zodiacForDate(date)
  const [recovered] = useState(() => readDraft(date))
  const [form, setForm] = useState(() => recovered?.entry || entry || newJournal(date))
  const [baseUpdatedAt, setBaseUpdatedAt] = useState(
    recovered?.baseUpdatedAt ?? entry?.updatedAt ?? '',
  )
  const [dirty, setDirty] = useState(Boolean(recovered))
  const [draftStored, setDraftStored] = useState(Boolean(recovered) && persistentPhotos())
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const changedElsewhere = (entry?.updatedAt || '') !== baseUpdatedAt
  useEffect(() => {
    if (!dirty) return
    const prevent = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }
    window.addEventListener('beforeunload', prevent)
    return () => window.removeEventListener('beforeunload', prevent)
  }, [dirty])
  function change(patch: Partial<JournalEntry>) {
    const next = { ...form, ...patch }
    setForm(next)
    setDirty(true)
    setError('')
    setSaved(false)
    setConfirmDelete(false)
    const draft = { entry: next, baseUpdatedAt }
    setDraftStored(writeDraft(date, draft))
  }
  function reloadEntry() {
    removeDraft(date)
    setForm(entry || newJournal(date))
    setBaseUpdatedAt(entry?.updatedAt || '')
    setDirty(false)
    setError('')
    setSaved(false)
  }
  function save(event: React.FormEvent) {
    event.preventDefault()
    const parsed = journalSchema.safeParse({
      ...form,
      title: form.title.trim(),
      body: form.body.trim(),
      highlight: form.highlight.trim(),
      updatedAt: new Date().toISOString(),
    })
    if (!parsed.success) {
      setError('เขียนเรื่องราว เลือกอารมณ์ หรือใส่เรื่องสำคัญสักอย่างก่อนบันทึก')
      return
    }
    if (onSave(parsed.data, baseUpdatedAt)) {
      removeDraft(date)
      setForm(parsed.data)
      setBaseUpdatedAt(parsed.data.updatedAt)
      setDirty(false)
      setSaved(true)
      setError('')
    } else setError('ยังบันทึกไม่ได้ กรุณาตรวจสถานะข้อมูล หากมีฉบับใหม่ให้คัดลอกข้อความของคุณก่อนเปิดฉบับล่าสุด')
  }
  return (
    <section className="diary-writing-page">
      <div className="diary-writing-header diary-volume-heading" data-sign={volume.id}>
        <BackgroundPicture
          className="diary-chapter-art"
          preferences={preferences}
          slot={`zodiac-${volume.id}`}
          fallback={zodiacArtwork(volume.id)}
        />
        <div>
          <Feather size={21} />
          <div>
            <h2>เรื่องราวของวันนี้</h2>
            <p>
              ราศี{volume.name} · {volume.english}
            </p>
          </div>
        </div>
        <span role="status">
          {dirty
            ? draftStored
              ? 'เก็บฉบับร่างในเครื่องแล้ว · ยังไม่บันทึกลงเล่ม'
              : 'ฉบับร่างในหน้านี้ · กดบันทึกก่อนปิด'
            : saved
              ? 'บันทึกลงเล่มแล้ว'
              : entry
                ? 'เก็บไว้ในสมุดแล้ว'
                : 'หน้าว่างสำหรับคุณ'}
        </span>
      </div>
      {(changedElsewhere || (recovered && dirty)) && (
        <div className="diary-draft-notice">
          <p>
            {changedElsewhere
              ? 'มีฉบับใหม่จากอีกหน้าต่างหรืออุปกรณ์ ข้อความที่คุณกำลังเขียนยังอยู่ คัดลอกข้อความก่อนเปิดฉบับล่าสุด'
              : 'เปิดฉบับร่างที่ยังไม่ได้บันทึกให้แล้ว'}
          </p>
          <Button variant="quiet" onClick={reloadEntry}>
            {changedElsewhere ? 'เปิดฉบับล่าสุด' : 'ทิ้งฉบับร่าง'}
          </Button>
        </div>
      )}
      <form className="diary-form" onSubmit={save}>
        <div className="diary-editor-scroll">
          <label className="diary-title-field">
            <span>
              ชื่อเรื่อง <small>ไม่บังคับ</small>
            </span>
            <input
              aria-label="ชื่อเรื่องบันทึก"
              value={form.title}
              placeholder="ตั้งชื่อให้วันนี้…"
              maxLength={200}
              onChange={(event) => change({ title: event.target.value })}
            />
          </label>
          <fieldset className="diary-mood-picker">
            <legend>
              วันนี้รู้สึกอย่างไร <small>ไม่บังคับ</small>
            </legend>
            {moods.map((mood) => (
              <button
                type="button"
                key={mood.id}
                data-mood={mood.id}
                aria-pressed={form.mood === mood.id}
                onClick={() => change({ mood: form.mood === mood.id ? '' : mood.id })}
              >
                <span />
                {mood.label}
              </button>
            ))}
          </fieldset>
          <label className="diary-body-field">
            <span>บันทึกประจำวัน</span>
            <textarea
              aria-label="บันทึกประจำวัน"
              value={form.body}
              maxLength={100000}
              placeholder="วันนี้มีเรื่องอะไรที่อยากเก็บไว้… เขียนได้ในแบบของคุณ"
              onChange={(event) => change({ body: event.target.value })}
            />
          </label>
          <label className="diary-highlight-field">
            <span>
              เรื่องสำคัญของวัน <small>ไม่บังคับ · ใช้รวมในสรุปเดือนและปี</small>
            </span>
            <textarea
              rows={2}
              maxLength={1000}
              value={form.highlight}
              onChange={(event) => change({ highlight: event.target.value })}
              placeholder="หนึ่งเรื่องที่อยากจำจากวันนี้"
            />
          </label>
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="diary-editor-footer">
          <span>{form.body.length.toLocaleString()} ตัวอักษร</span>
          {entry && (
            <Button variant="quiet" onClick={() => setConfirmDelete(!confirmDelete)}>
              <Trash2 size={15} />
              ลบหน้านี้
            </Button>
          )}
          <Button type="submit" variant="primary" disabled={changedElsewhere}>
            <Save size={16} />
            บันทึกลงสมุด
          </Button>
        </div>
        {confirmDelete && (
          <div className="diary-delete-confirm">
            <p>ลบบันทึกวันที่ {formatDate(date)}? การลบจะนำหน้านี้ออกจากเล่มรายเดือนและรายปีด้วย</p>
            <Button
              variant="danger"
              onClick={() => {
                if (entry && onDelete(entry)) {
                  removeDraft(date)
                  setForm(newJournal(date))
                  setBaseUpdatedAt('')
                  setDirty(false)
                  setSaved(false)
                  setConfirmDelete(false)
                } else setError('ลบไม่สำเร็จ กรุณาตรวจสถานะข้อมูลแล้วลองอีกครั้ง')
              }}
            >
              ยืนยันลบบันทึก
            </Button>
            <Button onClick={() => setConfirmDelete(false)}>เก็บไว้</Button>
          </div>
        )}
      </form>
    </section>
  )
}
