import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { AgendaEntry, LifeData } from '../lib/model'
import type { EditorTarget } from './editors'
import { agendaEntries, conflictingEntries } from '../lib/model'
import {
  addDays,
  addMonths,
  formatDate,
  monthDates,
  parseDate,
  timeLabel,
  weekDates,
} from '../lib/dates'
import { layoutEvents } from '../lib/calendar-layout'
import { useBox } from '../hooks/use-box'
import { Panel, PagedList, ViewTabs } from './paging'
import { EmptyState } from './ui'

/** Adapt day/week/month/year calendar content to measured viewport space without document scrolling. */
export function StationCalendar({
  data,
  today,
  onEdit,
}: {
  data: LifeData
  today: string
  onEdit: (target: EditorTarget) => void
}) {
  const [date, setDate] = useState(today),
    [view, setView] = useState('week'),
    [period, setPeriod] = useState('12')
  const { ref, width, height } = useBox<HTMLDivElement>(),
    entries = agendaEntries(data)
  const dates = weekDates(date),
    dayEntries = entries.filter((entry) => entry.date === date)
  const conflicts = conflictingEntries(entries)
  const open = (entry: AgendaEntry) => onEdit({ kind: entry.source, id: entry.id })
  function move(direction: number) {
    setDate(
      view === 'year' || view === 'month'
        ? addMonths(date, direction * (view === 'year' ? 12 : 1))
        : addDays(date, direction * (view === 'week' ? 7 : 1)),
    )
  }
  const columns = width >= 960 ? 4 : width >= 800 ? 3 : width >= 480 ? 2 : 1
  return (
    <div className="calendar-workbench">
      <aside className="calendar-rail">
        <div className="calendar-date-sculpture">
          <span>{formatDate(date, { weekday: 'long' })}</span>
          <strong>{parseDate(date).getDate()}</strong>
          <h2>{formatDate(date, { month: 'long', year: 'numeric' })}</h2>
        </div>
        <div className="rail-mini-week">
          {['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.', 'อา.'].map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
        <div className="rail-mini-month">
          {monthDates(date).map((day) => (
            <button
              type="button"
              key={day}
              className={`${day.slice(0, 7) !== date.slice(0, 7) ? 'outside' : ''} ${day === date ? 'selected' : ''} ${entries.some((entry) => entry.date === day) ? 'busy' : ''}`}
              aria-label={`เลือกวัน ${formatDate(day)}`}
              onClick={() => {
                setDate(day)
                setView('day')
              }}
            >
              {parseDate(day).getDate()}
            </button>
          ))}
        </div>
        <div className="calendar-rail-totals">
          <span>
            กำหนดการที่บันทึก
            <strong>
              {dayEntries.length}
              <small>รายการ</small>
            </strong>
          </span>
          <span>
            เวลาที่กันไว้
            <strong>
              {dayEntries.reduce((sum, item) => sum + item.end - item.start, 0)}
              <small>นาที</small>
            </strong>
          </span>
        </div>
        <button className="button button-primary" onClick={() => onEdit({ kind: 'event', date })}>
          เพิ่มนัดหมาย
        </button>
      </aside>
      <div className="station-layout fixed-calendar" ref={ref}>
        <div className="station-calendar-toolbar">
          <div className="calendar-range">
            <button type="button" aria-label="ช่วงก่อนหน้า" onClick={() => move(-1)}>
              <ChevronLeft size={17} />
            </button>
            <button type="button" onClick={() => setDate(today)}>
              วันนี้
            </button>
            <button type="button" aria-label="ช่วงถัดไป" onClick={() => move(1)}>
              <ChevronRight size={17} />
            </button>
            <strong>
              {formatDate(
                date,
                view === 'year' ? { year: 'numeric' } : { month: 'long', year: 'numeric' },
              )}
            </strong>
          </div>
          <ViewTabs
            value={view}
            options={[
              { value: 'day', label: 'วัน' },
              { value: 'week', label: 'สัปดาห์' },
              { value: 'month', label: 'เดือน' },
              { value: 'year', label: 'ปี' },
            ]}
            onChange={setView}
            label="มุมมองปฏิทิน"
          />
        </div>
        {view === 'year' ? (
          <Panel title={`ปฏิทินรายปี ${parseDate(date).getFullYear()}`}>
            <PagedList
              items={Array.from(
                { length: 12 },
                (_, index) => `${date.slice(0, 4)}-${String(index + 1).padStart(2, '0')}-01`,
              )}
              columns={columns}
              rowHeight={160}
              gap={16}
              label="เดือน"
              className="year-paged"
              render={(month) => (
                <button
                  key={month}
                  className="fixed-year-month year-month"
                  onClick={() => {
                    setDate(month)
                    setView('month')
                  }}
                  aria-label={`เปิดเดือน${formatDate(month, { month: 'long', year: 'numeric' })}`}
                >
                  <strong>{formatDate(month, { month: 'long' })}</strong>
                  <div className="fixed-mini-weekdays">
                    {['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.', 'อา.'].map((label) => (
                      <span key={label}>{label}</span>
                    ))}
                  </div>
                  <div className="fixed-mini-days">
                    {monthDates(month).map((day) => (
                      <span
                        key={day}
                        className={`${day.slice(0, 7) !== month.slice(0, 7) ? 'outside' : ''} ${day === today ? 'today' : ''} ${entries.some((entry) => entry.date === day) ? 'busy' : ''}`}
                      >
                        {parseDate(day).getDate()}
                      </span>
                    ))}
                  </div>
                </button>
              )}
            />
          </Panel>
        ) : view === 'month' ? (
          <Panel
            title={formatDate(date, { month: 'long', year: 'numeric' })}
            action="เพิ่มนัดหมาย"
            onAction={() => onEdit({ kind: 'event', date })}
          >
            <div className="fixed-month">
              <div className="fixed-month-weekdays">
                {['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.', 'อา.'].map((label) => (
                  <span key={label}>{label}</span>
                ))}
              </div>
              <div
                className="fixed-month-days"
                style={{ gridTemplateRows: `repeat(${monthDates(date).length / 7},minmax(0,1fr))` }}
              >
                {monthDates(date).map((day) => {
                  const records = entries.filter((entry) => entry.date === day)
                  return (
                    <button
                      key={day}
                      className={`${day === today ? 'today' : ''} ${day.slice(0, 7) !== date.slice(0, 7) ? 'outside' : ''}`}
                      onClick={() => {
                        setDate(day)
                        setView('day')
                      }}
                      aria-label={`${formatDate(day, { day: 'numeric', month: 'long', year: 'numeric' })} ${records.length} กำหนดการ`}
                    >
                      <strong>{parseDate(day).getDate()}</strong>
                      <span>{records.length > 0 ? `${records.length} รายการ` : ''}</span>
                      {width > 800 && records[0] && <small>{records[0].title}</small>}
                    </button>
                  )
                })}
              </div>
            </div>
          </Panel>
        ) : (
          <>
            <div className="fixed-week-strip">
              {dates.map((day) => (
                <button
                  key={day}
                  aria-pressed={day === date}
                  className={day === date ? 'selected' : ''}
                  onClick={() => setDate(day)}
                >
                  <span>{formatDate(day, { weekday: 'short' })}</span>
                  <strong>{parseDate(day).getDate()}</strong>
                  <small>{entries.filter((entry) => entry.date === day).length || ''}</small>
                </button>
              ))}
            </div>
            {view === 'week' && width >= 850 && height >= 380 ? (
              <>
                <ViewTabs
                  value={period}
                  options={['0', '6', '12', '18'].map((value) => {
                    const start = Number(value),
                      count = entries.filter(
                        (entry) =>
                          dates.includes(entry.date) &&
                          entry.start < (start + 6) * 60 &&
                          entry.end > start * 60,
                      ).length
                    return {
                      value,
                      label: `${timeLabel(start * 60)}–${timeLabel((start + 6) * 60 - 1)} (${count})`,
                    }
                  })}
                  onChange={setPeriod}
                  label="ช่วงเวลาของสัปดาห์"
                />
                <div className="fixed-week-grid">
                  <div className="fixed-hours">
                    {Array.from({ length: 6 }, (_, index) => (
                      <span key={index} style={{ top: `${(index / 6) * 100}%` }}>
                        {timeLabel((Number(period) + index) * 60)}
                      </span>
                    ))}
                    <span style={{ top: '100%', transform: 'translateY(-100%)' }}>
                      {timeLabel((Number(period) + 6) * 60 - 1)}
                    </span>
                  </div>
                  {dates.map((day) => {
                    const start = Number(period) * 60,
                      end = start + 360
                    const laidOut = layoutEvents(
                      entries.filter(
                        (entry) => entry.date === day && entry.start < end && entry.end > start,
                      ),
                    )
                    const visible = laidOut.filter(({ lane }) => lane < 2)
                    const hiddenCount = laidOut.length - visible.length
                    return (
                      <div key={day} className="fixed-week-column">
                        {visible.map(({ entry, lane, columns: lanes }) => (
                          <button
                            key={`${entry.source}-${entry.id}`}
                            className={`week-event fixed-week-event ${entry.goalId ? 'tone-goal' : entry.source === 'task' ? 'tone-task' : 'tone-event'}`}
                            style={{
                              top: `${((Math.max(entry.start, start) - start) / 360) * 100}%`,
                              height: `max(23px,${((Math.min(entry.end, end) - Math.max(entry.start, start)) / 360) * 100}%)`,
                              left: `calc(${(lane / Math.min(2, lanes)) * 100}% + 2px)`,
                              width: `calc(${100 / Math.min(2, lanes)}% - 4px)`,
                            }}
                            onClick={() => open(entry)}
                            title={`${entry.title} · ${timeLabel(entry.start)}–${timeLabel(entry.end)}`}
                            aria-label={`${entry.title} ${formatDate(day)} ${timeLabel(entry.start)} ถึง ${timeLabel(entry.end)}`}
                          >
                            <time>{timeLabel(entry.start)}</time>
                            <span>{entry.title}</span>
                          </button>
                        ))}
                        {hiddenCount > 0 && (
                          <button
                            type="button"
                            className="fixed-week-more"
                            aria-label={`ดูอีก ${hiddenCount} รายการ ${formatDate(day)}`}
                            onClick={() => {
                              setDate(day)
                              setView('day')
                            }}
                          >
                            +{hiddenCount} รายการ · ดูวัน
                          </button>
                        )}
                      </div>
                    )
                  })}
                </div>
              </>
            ) : (
              <Panel
                title={formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}
                action="กันเวลาทำงาน"
                onAction={() => onEdit({ kind: 'task', date })}
              >
                <PagedList
                  items={dayEntries}
                  rowHeight={72}
                  label="กำหนดการ"
                  render={(entry) => (
                    <button
                      className={`station-agenda-row agenda-block ${entry.goalId ? 'goal' : entry.source === 'task' ? 'task' : ''}`}
                      key={entry.id}
                      onClick={() => open(entry)}
                    >
                      <span className="station-agenda-time">{timeLabel(entry.start)}</span>
                      <span className="station-agenda-title">
                        <strong>{entry.title}</strong>
                        <small>
                          {timeLabel(entry.start)}–{timeLabel(entry.end)}
                          {conflicts.has(entry.id) && (
                            <span className="conflict-label"> · เวลาซ้อนกัน</span>
                          )}
                        </small>
                      </span>
                    </button>
                  )}
                  empty={
                    <EmptyState
                      title="ยังไม่มีนัดหมายวันนี้"
                      action="เพิ่มกำหนดการ"
                      onAction={() => onEdit({ kind: 'event', date })}
                    />
                  }
                />
              </Panel>
            )}
          </>
        )}
        <div className="station-context-status">
          <span>
            ปฏิทิน /{' '}
            {view === 'year'
              ? 'รายปี · เลือกเดือนเพื่อดูต่อ'
              : view === 'month'
                ? 'รายเดือน · เลือกวันเพื่อดูต่อ'
                : view === 'week'
                  ? 'รายสัปดาห์'
                  : 'รายวัน'}
          </span>
          <span>เวลา 24 ชั่วโมง · 00:00–23:59</span>
        </div>
      </div>
    </div>
  )
}
