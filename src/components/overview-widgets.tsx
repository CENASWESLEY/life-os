import { useEffect, useState } from 'react'
import {
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Plus,
} from 'lucide-react'
import type { LifeData, Page } from '../lib/model'
import { agendaEntries } from '../lib/model'
import { addMonths, dateKey, formatDate, monthDates, timeLabel } from '../lib/dates'
import { heroSlots } from '../lib/appearance'
import { zodiacArtwork, zodiacForDate } from '../lib/zodiac'
import type { EditorTarget } from './editors'
import { BackgroundPicture } from './appearance'

/** Cycle independent framed hero images while respecting manual pause, visibility and reduced motion. */
export function HeroSlideshow({ preferences }: { preferences: LifeData['preferences'] }) {
  const custom = heroSlots.filter((slot) => preferences.backgroundImages[slot])
  const slots = custom.length ? custom : ['overview-identity']
  const signature = slots
    .map((slot) => `${slot}:${preferences.backgroundImages[slot] || ''}`)
    .join('|')
  const [index, setIndex] = useState(0),
    [paused, setPaused] = useState(false)
  const [visible, setVisible] = useState(() => !document.hidden)
  const [reduced, setReduced] = useState(
    () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const active = index % slots.length
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const motion = () => setReduced(media.matches),
      visibility = () => setVisible(!document.hidden)
    media.addEventListener('change', motion)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      media.removeEventListener('change', motion)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [])
  useEffect(() => {
    if (slots.length < 2 || paused || !visible || reduced || !preferences.motion) return
    const timer = window.setTimeout(() => setIndex((value) => (value + 1) % slots.length), 10000)
    return () => window.clearTimeout(timer)
  }, [active, signature, slots.length, paused, visible, reduced, preferences.motion])
  return (
    <>
      <div className="hero-slides" aria-hidden="true">
        {slots.map((slot, order) => (
          <div
            className="hero-slide"
            key={`${slot}:${preferences.backgroundImages[slot] || ''}`}
            data-active={order === active}
          >
            <BackgroundPicture
              preferences={preferences}
              slot={slot}
              fallback={zodiacArtwork(zodiacForDate(dateKey()).id)}
              className="overview-identity-art"
            />
          </div>
        ))}
      </div>
      {slots.length > 1 && (
        <div className="hero-slide-controls" aria-label="ภาพหลัก">
          <span className="hero-slide-dots">
            {slots.map((slot, order) => (
              <button
                type="button"
                key={slot}
                aria-label={`แสดงภาพหลัก ${order + 1}`}
                aria-pressed={order === active}
                onClick={() => setIndex(order)}
              >
                <i />
              </button>
            ))}
          </span>
          <span>
            {active + 1} / {slots.length}
          </span>
          <button
            type="button"
            onClick={() => setPaused(!paused)}
            aria-label={paused ? 'เล่นภาพหลักต่อ' : 'หยุดภาพหลักชั่วคราว'}
            aria-pressed={paused}
          >
            {paused ? <Play size={14} /> : <Pause size={14} />}
          </button>
        </div>
      )}
    </>
  )
}

/** Select a day and expose its real calendar entries and unscheduled tasks in the overview. */
export function OverviewMonthCalendar({
  data,
  today,
  onEdit,
  onNavigate,
}: {
  data: LifeData
  today: string
  onEdit: (target: EditorTarget) => void
  onNavigate: (page: Page) => void
}) {
  const [month, setMonth] = useState(today),
    [selected, setSelected] = useState(today)
  const [now, setNow] = useState(() => new Date().getHours() * 60 + new Date().getMinutes())
  useEffect(() => {
    const tick = () => {
      if (!document.hidden) setNow(new Date().getHours() * 60 + new Date().getMinutes())
    }
    const timer = window.setInterval(tick, 30000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  const days = monthDates(month),
    entries = [
      ...agendaEntries(data).filter((entry) => !entry.done),
      ...data.tasks
        .filter((task) => !task.done && !task.startTime && (task.plannedDate || task.dueDate))
        .map((task) => ({
          id: task.id,
          source: 'task' as const,
          title: task.title,
          date: task.plannedDate || task.dueDate,
          start: null,
          end: null,
        })),
    ].sort((a, b) => a.date.localeCompare(b.date) || (a.start ?? 1440) - (b.start ?? 1440))
  const rows = entries.filter((entry) => entry.date === selected)
  const visibleRows =
    selected === today ? rows.filter((entry) => entry.end === null || entry.end > now) : rows
  const monthEntries = entries.filter((entry) => entry.date.startsWith(month.slice(0, 7)))
  const dayCounts = new Map<string, number>()
  monthEntries.forEach((entry) => dayCounts.set(entry.date, (dayCounts.get(entry.date) || 0) + 1))
  function move(direction: number) {
    const next = addMonths(`${month.slice(0, 7)}-01`, direction)
    setMonth(next)
    setSelected(next)
  }
  return (
    <section className="overview-month-calendar" aria-label="ปฏิทินรายเดือนในภาพรวม">
      <header>
        <span>
          <CalendarDays size={17} />
          <strong>{formatDate(month, { month: 'long', year: 'numeric' })}</strong>
        </span>
        <div>
          <button type="button" aria-label="ภาพรวม เดือนก่อนหน้า" onClick={() => move(-1)}>
            <ChevronLeft size={16} />
          </button>
          <button type="button" aria-label="ภาพรวม เดือนถัดไป" onClick={() => move(1)}>
            <ChevronRight size={16} />
          </button>
          <button type="button" aria-label="เปิดปฏิทินเต็มหน้า" onClick={() => onNavigate('calendar')}>
            <ArrowUpRight size={16} />
          </button>
        </div>
      </header>
      <div className="overview-month-caption">
        <span>{monthEntries.length} กำหนดการในเดือนนี้</span>
        <button
          type="button"
          onClick={() => {
            setMonth(today)
            setSelected(today)
          }}
        >
          วันนี้
        </button>
      </div>
      <div className="overview-weekdays" aria-hidden="true">
        {['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'].map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div
        className="overview-month-days"
        style={{ gridTemplateRows: `repeat(${days.length / 7}, minmax(0, 1fr))` }}
      >
        {days.map((day) => (
          <button
            type="button"
            key={day}
            data-outside={!day.startsWith(month.slice(0, 7))}
            data-today={day === today}
            aria-pressed={day === selected}
            aria-label={`${formatDate(day, { day: 'numeric', month: 'long', year: 'numeric' })} · ${dayCounts.get(day) || 0} กำหนดการ`}
            onClick={() => {
              setSelected(day)
              if (!day.startsWith(month.slice(0, 7))) setMonth(day)
            }}
          >
            <span>{Number(day.slice(-2))}</span>
            <i data-count={dayCounts.get(day) || 0} />
          </button>
        ))}
      </div>
      <div className="overview-day-agenda">
        <div>
          <strong>{selected === today ? 'กำหนดการที่เหลือวันนี้' : formatDate(selected)}</strong>
          <button
            type="button"
            aria-label={`เพิ่มนัดหมาย ${selected}`}
            onClick={() => onEdit({ kind: 'event', date: selected })}
          >
            <Plus size={15} />
          </button>
        </div>
        {visibleRows.length ? (
          visibleRows.slice(0, 2).map((entry) => (
            <button
              type="button"
              key={`${entry.source}:${entry.id}`}
              onClick={() => onEdit({ kind: entry.source, id: entry.id })}
            >
              <time>{entry.start === null ? 'ทั้งวัน' : timeLabel(entry.start)}</time>
              <span>{entry.title}</span>
            </button>
          ))
        ) : (
          <p>
            {rows.length
              ? `ผ่านกำหนดการวันนี้แล้ว ${rows.length} รายการ`
              : 'ยังไม่มีกำหนดการ · กันเวลาให้สิ่งสำคัญ'}
          </p>
        )}
        {visibleRows.length > 2 && (
          <button
            type="button"
            className="overview-more-agenda"
            onClick={() => onNavigate('calendar')}
          >
            ดูอีก {visibleRows.length - 2} รายการ <ArrowUpRight size={12} />
          </button>
        )}
      </div>
    </section>
  )
}
