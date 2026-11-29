import { useState } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import type { AgendaEntry, LifeData } from '../lib/model'
import type { EditorTarget } from './editors'
import { agendaEntries, conflictingEntries } from '../lib/model'
import {
  addDays,
  addMonths,
  dateKey,
  formatDate,
  monthDates,
  parseDate,
  timeLabel,
  weekDates,
} from '../lib/dates'
import { Agenda, Button, PageHeading, Segmented } from './ui'

export function CalendarPage({
  data,
  onEdit,
  initialDate,
}: {
  data: LifeData
  onEdit: (target: EditorTarget) => void
  initialDate: string
}) {
  const [date, setDate] = useState(initialDate),
    [view, setView] = useState<'day' | 'week' | 'month' | 'year'>('week')
  const entries = agendaEntries(data),
    conflicts = conflictingEntries(entries),
    dates = weekDates(date),
    today = dateKey()
  function navigate(direction: number) {
    setDate(
      view === 'month' || view === 'year'
        ? addMonths(date, direction * (view === 'year' ? 12 : 1))
        : addDays(date, direction * (view === 'week' ? 7 : 1)),
    )
  }
  const open = (entry: AgendaEntry) => onEdit({ kind: entry.source, id: entry.id })
  return (
    <>
      <PageHeading
        title="เวลาของคุณ"
        subtitle={`${formatDate(date, { month: 'long', year: 'numeric' })} · ${Intl.DateTimeFormat().resolvedOptions().timeZone}`}
      >
        <Button variant="primary" onClick={() => onEdit({ kind: 'event', date })}>
          <Plus size={17} />
          <span className="desktop-label">เพิ่มนัดหมาย</span>
        </Button>
      </PageHeading>
      <div className="calendar-toolbar">
        <div className="calendar-navigation">
          <Button className="icon-button" onClick={() => navigate(-1)} aria-label="ช่วงก่อนหน้า">
            <ChevronLeft size={18} />
          </Button>
          <Button onClick={() => setDate(today)}>วันนี้</Button>
          <Button className="icon-button" onClick={() => navigate(1)} aria-label="ช่วงถัดไป">
            <ChevronRight size={18} />
          </Button>
        </div>
        <Segmented
          label="มุมมองปฏิทิน"
          value={view}
          onChange={setView}
          options={[
            { value: 'day', label: 'วัน' },
            { value: 'week', label: 'สัปดาห์' },
            { value: 'month', label: 'เดือน' },
            { value: 'year', label: 'ปี' },
          ]}
        />
      </div>
      {view !== 'month' && view !== 'year' && (
        <div className="week-strip">
          {dates.map((day) => (
            <button
              key={day}
              className={`${day === date ? 'selected' : ''} ${day === today ? 'is-today' : ''}`}
              aria-pressed={day === date}
              onClick={() => setDate(day)}
            >
              <span>{formatDate(day, { weekday: 'short' })}</span>
              <strong>{parseDate(day).getDate()}</strong>
              <span
                className={`day-marker ${entries.some((entry) => entry.date === day) ? 'has-events' : ''}`}
              />
            </button>
          ))}
        </div>
      )}
      {view === 'year' ? (
        <div className="year-grid" aria-label={`ปฏิทินรายปี ${parseDate(date).getFullYear()}`}>
          {Array.from({ length: 12 }, (_, index) => {
            const month = `${date.slice(0, 4)}-${String(index + 1).padStart(2, '0')}-01`
            return (
              <section className="year-month" key={month}>
                <button
                  className="year-month-title"
                  onClick={() => {
                    setDate(month)
                    setView('month')
                  }}
                >
                  {formatDate(month, { month: 'long' })}
                </button>
                <div className="mini-weekdays">
                  {['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.', 'อา.'].map((day) => (
                    <span key={day}>{day}</span>
                  ))}
                </div>
                <div className="mini-month-days">
                  {monthDates(month).map((day) => {
                    const count = entries.filter((entry) => entry.date === day).length
                    return (
                      <button
                        key={day}
                        className={`${day.slice(0, 7) !== month.slice(0, 7) ? 'outside-month' : ''} ${day === today ? 'is-today' : ''} ${count ? 'has-events' : ''}`}
                        aria-label={`${formatDate(day, { day: 'numeric', month: 'long', year: 'numeric' })} ${count} กำหนดการ`}
                        onClick={() => {
                          setDate(day)
                          setView('day')
                        }}
                      >
                        <span>{parseDate(day).getDate()}</span>
                        {count > 0 && <i aria-hidden="true" />}
                      </button>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
      ) : view === 'month' ? (
        <div className="month-grid" aria-label="ปฏิทินเดือน">
          <div className="month-weekdays">
            {['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.', 'อา.'].map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>
          <div className="month-days">
            {monthDates(date).map((day) => {
              const list = entries.filter((entry) => entry.date === day)
              return (
                <button
                  key={day}
                  className={`month-day ${day.slice(0, 7) !== date.slice(0, 7) ? 'outside-month' : ''} ${day === today ? 'is-today' : ''} ${day === date ? 'selected' : ''}`}
                  aria-label={`${formatDate(day)} ${list.length} กำหนดการ`}
                  aria-pressed={day === date}
                  onClick={() => setDate(day)}
                >
                  <span className="month-number">{parseDate(day).getDate()}</span>
                  <span className="month-event-list">
                    {list.slice(0, 2).map((entry) => (
                      <span key={entry.id} className={entry.goalId ? 'goal-color' : ''}>
                        {entry.title}
                      </span>
                    ))}
                    {list.length > 2 && <span>อีก {list.length - 2} รายการ</span>}
                  </span>
                  <span className="month-event-count">
                    {list.length > 0 && `${list.length} นัด`}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      ) : view === 'week' ? (
        <div className="week-desktop">
          <WeekGrid dates={dates} entries={entries} conflicts={conflicts} onOpen={open} />
        </div>
      ) : null}
      {view !== 'year' && (
        <section className={`${view === 'week' ? 'week-mobile' : ''} calendar-day-agenda`}>
          <div className="section-heading">
            <h2>{formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
            <button className="text-button" onClick={() => onEdit({ kind: 'task', date })}>
              <Plus size={16} />
              กันเวลาทำงาน
            </button>
          </div>
          <Agenda
            entries={entries}
            conflicts={conflicts}
            onOpen={open}
            date={date}
            onAdd={() => onEdit({ kind: 'event', date })}
          />
        </section>
      )}
      <div className="calendar-legend">
        <span>
          <i />
          นัดหมาย
        </span>
        <span>
          <i className="task-color" />
          เวลาทำงาน
        </span>
        <span>
          <i className="goal-color" />
          เวลาให้เป้าหมาย
        </span>
      </div>
      {conflicts.size > 0 && <p className="form-hint">บางรายการมีเวลาซ้อนกัน แตะรายการเพื่อปรับเวลาได้</p>}
    </>
  )
}

function WeekGrid({
  dates,
  entries,
  conflicts,
  onOpen,
}: {
  dates: string[]
  entries: AgendaEntry[]
  conflicts: Set<string>
  onOpen: (entry: AgendaEntry) => void
}) {
  const visible = entries.filter((entry) => dates.includes(entry.date))
  const startHour = Math.min(8, ...visible.map((entry) => Math.floor(entry.start / 60)))
  const endHour = Math.max(20, ...visible.map((entry) => Math.ceil(entry.end / 60)))
  const height = (endHour - startHour) * 64
  return (
    <div
      className="week-grid"
      style={{ '--calendar-height': `${height}px` } as React.CSSProperties}
    >
      <div className="hour-labels">
        {Array.from({ length: endHour - startHour + 1 }, (_, index) => (
          <span key={index} style={{ top: index * 64 }}>
            {timeLabel((startHour + index) * 60)}
          </span>
        ))}
      </div>
      {dates.map((date) => {
        const daily = visible.filter((entry) => entry.date === date)
        const lanes = layoutEvents(daily)
        return (
          <div className="week-column" key={date}>
            {lanes.map(({ entry, lane, columns }) => (
              <button
                className={`week-event ${entry.goalId ? 'tone-goal' : entry.source === 'task' ? 'tone-task' : 'tone-event'} ${entry.done ? 'is-done' : ''}`}
                key={entry.id}
                onClick={() => onOpen(entry)}
                style={{
                  top: ((entry.start - startHour * 60) / 60) * 64,
                  height: Math.max(26, ((entry.end - entry.start) / 60) * 64 - 3),
                  left: `calc(${(lane / columns) * 100}% + 3px)`,
                  width: `calc(${100 / columns}% - 6px)`,
                }}
                title={`${entry.title} ${timeLabel(entry.start)}–${timeLabel(entry.end)}${conflicts.has(entry.id) ? ' · เวลาซ้อนกัน' : ''}`}
                aria-label={`${entry.title} ${formatDate(date)} ${timeLabel(entry.start)} ถึง ${timeLabel(entry.end)}${conflicts.has(entry.id) ? ' มีเวลาซ้อนกัน' : ''}`}
              >
                <time>{timeLabel(entry.start)}</time>
                <span>{entry.title}</span>
                {conflicts.has(entry.id) && <span className="conflict-dot" aria-hidden="true" />}
              </button>
            ))}
          </div>
        )
      })}
    </div>
  )
}

export function layoutEvents(
  events: AgendaEntry[],
): { entry: AgendaEntry; lane: number; columns: number }[] {
  const sorted = [...events].sort((a, b) => a.start - b.start || b.end - a.end)
  const result: { entry: AgendaEntry; lane: number; columns: number }[] = []
  let group: typeof result = [],
    groupEnd = -1,
    laneEnds: number[] = []
  const finish = () => {
    for (const item of group) item.columns = laneEnds.length
    result.push(...group)
    group = []
    laneEnds = []
  }
  for (const entry of sorted) {
    if (entry.start >= groupEnd && group.length) finish()
    let lane = laneEnds.findIndex((end) => end <= entry.start)
    if (lane === -1) lane = laneEnds.length
    laneEnds[lane] = entry.end
    group.push({ entry, lane, columns: 1 })
    groupEnd = Math.max(groupEnd, entry.end)
  }
  finish()
  return result
}
