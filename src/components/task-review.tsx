import { useState } from 'react'
import {
  ArrowUpRight,
  Check,
  Circle,
  CircleCheck,
  ChevronLeft,
  ChevronRight,
  Search,
} from 'lucide-react'
import type { StationProps } from './station'
import type { Task } from '../lib/model'
import { addMonths, formatDate, timeLabel } from '../lib/dates'
import {
  completedByMonth,
  taskCompletedDay,
  taskCreatedDay,
  taskHistoryRows,
  taskHistoryStats,
} from '../lib/task-history'
import type { TaskHistoryBasis } from '../lib/task-history'
import { EmptyState } from './ui'
import { PagedList } from './paging'

function completionTime(task: Task) {
  if (!task.completedAt) return ''
  const time = new Date(task.completedAt)
  return timeLabel(time.getHours() * 60 + time.getMinutes())
}

/** Show actual local-day closures separately from unfinished tasks planned or due today. */
export function TaskTodayCard({
  props,
  onHistory,
}: {
  props: StationProps
  onHistory: () => void
}) {
  const [tab, setTab] = useState('done')
  const done = props.data.tasks
    .filter((task) => taskCompletedDay(task) === props.today)
    .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt))
  const planned = props.data.tasks
    .filter(
      (task) => !task.done && (task.plannedDate === props.today || task.dueDate === props.today),
    )
    .sort((a, b) => (a.startTime || '99:99').localeCompare(b.startTime || '99:99'))
  const rows = tab === 'done' ? done : planned
  return (
    <aside className="task-today-card" aria-label="งานของวันนี้">
      <header>
        <span>
          <CircleCheck size={18} />
          วันนี้ของคุณ
        </span>
        <time>{formatDate(props.today, { day: 'numeric', month: 'long' })}</time>
      </header>
      <div className="task-today-counts">
        <div>
          <strong>{done.length}</strong>
          <span>เสร็จวันนี้</span>
        </div>
        <div>
          <strong>{planned.length}</strong>
          <span>รอทำวันนี้</span>
        </div>
      </div>
      <div className="task-today-tabs" role="group" aria-label="รายการงานวันนี้">
        <button type="button" aria-pressed={tab === 'done'} onClick={() => setTab('done')}>
          ปิดแล้ว
        </button>
        <button type="button" aria-pressed={tab === 'planned'} onClick={() => setTab('planned')}>
          รอทำ
        </button>
      </div>
      <PagedList
        items={rows}
        rowHeight={72}
        label="งานวันนี้"
        className="task-today-feed"
        render={(task) => (
          <button
            type="button"
            className="task-today-row"
            key={task.id}
            onClick={() => props.onEdit({ kind: 'task', id: task.id })}
          >
            <span className="task-today-mark">
              {task.done ? <Check size={13} /> : <Circle size={13} />}
            </span>
            <span>
              <strong className="task-today-title">{task.title}</strong>
              <small>
                {task.done ? `ปิด ${completionTime(task)}` : task.startTime || 'ไม่ระบุเวลา'} ·{' '}
                {task.area}
              </small>
            </span>
            <ArrowUpRight size={14} />
          </button>
        )}
        empty={
          <EmptyState
            title={tab === 'done' ? 'ยังไม่มีงานที่ปิดวันนี้' : 'ไม่มีงานที่วางไว้วันนี้'}
            description={
              tab === 'done' ? 'งานที่ทำเสร็จจะมาอยู่ตรงนี้ ตามวันที่กดปิดงาน' : 'นับจากวันที่ตั้งใจทำหรือกำหนดส่งวันนี้'
            }
          />
        }
      />
      <button type="button" className="task-history-link" onClick={onHistory}>
        ย้อนดูเดือนและปี <ArrowUpRight size={15} />
      </button>
    </aside>
  )
}

/** Review task creation and completion periods without inventing timestamps for legacy closures. */
export function TaskHistory({
  props,
  initiallyCompleted = false,
}: {
  props: StationProps
  initiallyCompleted?: boolean
}) {
  const [mode, setMode] = useState<'month' | 'year'>('month'),
    [date, setDate] = useState(`${props.today.slice(0, 7)}-01`)
  const [basis, setBasis] = useState<TaskHistoryBasis>(
      initiallyCompleted ? 'completed' : 'created',
    ),
    [status, setStatus] = useState('all'),
    [search, setSearch] = useState('')
  const prefix = mode === 'month' ? date.slice(0, 7) : date.slice(0, 4)
  const stats = taskHistoryStats(props.data.tasks, prefix)
  const rows = taskHistoryRows(props.data.tasks, prefix, basis, status, search)
  const trend = completedByMonth(props.data.tasks, date.slice(0, 4)),
    max = Math.max(1, ...trend)
  const years = [
    ...new Set([
      Number(props.today.slice(0, 4)) - 1,
      Number(props.today.slice(0, 4)),
      Number(props.today.slice(0, 4)) + 1,
      Number(date.slice(0, 4)),
      ...props.data.tasks.flatMap((task) => [
        Number(taskCreatedDay(task).slice(0, 4)),
        ...(taskCompletedDay(task) ? [Number(taskCompletedDay(task).slice(0, 4))] : []),
      ]),
    ]),
  ].sort((a, b) => b - a)
  const periodLabel =
    mode === 'month'
      ? formatDate(date, { month: 'long', year: 'numeric' })
      : `ปี ${date.slice(0, 4)}`
  return (
    <section className="task-history" aria-label="ทบทวนงานย้อนหลัง">
      <div className="task-history-period-bar">
        <div className="task-history-mode" role="group" aria-label="ช่วงทบทวนงาน">
          <button type="button" aria-pressed={mode === 'month'} onClick={() => setMode('month')}>
            รายเดือน
          </button>
          <button type="button" aria-pressed={mode === 'year'} onClick={() => setMode('year')}>
            รายปี
          </button>
        </div>
        <div className="task-history-period">
          <button
            type="button"
            aria-label="ช่วงทบทวนก่อนหน้า"
            onClick={() => setDate(addMonths(date, mode === 'month' ? -1 : -12))}
          >
            <ChevronLeft size={16} />
          </button>
          {mode === 'month' ? (
            <input
              type="month"
              aria-label="เดือนที่ทบทวน"
              value={date.slice(0, 7)}
              onChange={(event) => {
                if (/^\d{4}-\d{2}$/.test(event.target.value)) setDate(`${event.target.value}-01`)
              }}
            />
          ) : (
            <select
              aria-label="ปีที่ทบทวน"
              value={date.slice(0, 4)}
              onChange={(event) => setDate(`${event.target.value}-${date.slice(5)}`)}
            >
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            aria-label="ช่วงทบทวนถัดไป"
            onClick={() => setDate(addMonths(date, mode === 'month' ? 1 : 12))}
          >
            <ChevronRight size={16} />
          </button>
        </div>
        <span className="task-history-period-name">{periodLabel}</span>
      </div>
      <div className="task-history-overview" data-annual={mode === 'year'}>
        <div className="task-history-stats">
          {[
            ['สร้างใหม่', stats.created],
            ['ปิดงาน', stats.completed],
            ['สร้างแล้วยังค้าง', stats.open],
            ['มีกำหนดส่ง', stats.due],
          ].map(([label, value]) => (
            <div key={label}>
              <span>{label}</span>
              <strong>
                {value}
                <small>งาน</small>
              </strong>
            </div>
          ))}
        </div>
        {mode === 'year' && (
          <div className="task-history-trend">
            <span>งานที่ปิดในแต่ละเดือน</span>
            <div>
              {trend.map((count, index) => (
                <button
                  type="button"
                  key={index}
                  aria-label={`${formatDate(`${date.slice(0, 4)}-${String(index + 1).padStart(2, '0')}-01`, { month: 'long' })} · ปิด ${count} งาน`}
                  onClick={() => {
                    setDate(`${date.slice(0, 4)}-${String(index + 1).padStart(2, '0')}-01`)
                    setMode('month')
                    setBasis('completed')
                  }}
                >
                  <span>
                    <i style={{ height: `${(count / max) * 100}%` }} />
                  </span>
                  <small>{index + 1}</small>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="task-history-filters">
        <label>
          <span>ดูงานตาม</span>
          <select
            aria-label="วันที่อ้างอิงงานย้อนหลัง"
            value={basis}
            onChange={(event) => setBasis(event.target.value as TaskHistoryBasis)}
          >
            <option value="created">วันที่สร้างงาน</option>
            <option value="completed">วันที่ปิดงาน</option>
            <option value="undated">ปิดงานไม่ระบุวันที่ ({stats.undated})</option>
          </select>
        </label>
        {basis === 'created' && (
          <label>
            <span>สถานะ</span>
            <select
              aria-label="สถานะงานย้อนหลัง"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="all">ทั้งหมด</option>
              <option value="open">ยังเปิดอยู่</option>
              <option value="done">เสร็จแล้ว</option>
            </select>
          </label>
        )}
        <label className="task-history-search">
          <Search size={16} />
          <input
            type="search"
            aria-label="ค้นหางานย้อนหลัง"
            placeholder="ค้นชื่อ รายละเอียด หรือหมวดงาน"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
      </div>
      <p className="task-history-scope">
        {basis === 'undated'
          ? 'งานเก่าที่ไม่มีวันที่ปิด · ไม่ผูกกับเดือนหรือปีที่เลือก'
          : `รายการอ้างอิง${basis === 'completed' ? 'วันที่ปิดงานจริง' : 'วันที่สร้างงาน'} · ${periodLabel}`}
        <span>{rows.length} งานตรงตัวกรอง</span>
      </p>
      <PagedList
        key={`${prefix}-${basis}-${status}-${search}`}
        className="task-history-list"
        items={rows}
        rowHeight={82}
        label="ประวัติงาน"
        render={(task) => (
          <button
            type="button"
            className="task-history-row"
            key={task.id}
            onClick={() => props.onEdit({ kind: 'task', id: task.id })}
          >
            <span className="task-history-mark" data-done={task.done}>
              {task.done ? <CircleCheck size={20} /> : <Circle size={20} />}
            </span>
            <span className="task-history-copy">
              <strong className="task-title">{task.title}</strong>
              <small>
                {task.area} · สร้าง{' '}
                {formatDate(taskCreatedDay(task), {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </small>
              <span>
                {task.done
                  ? task.completedAt
                    ? `ปิด ${formatDate(taskCompletedDay(task), { day: 'numeric', month: 'short', year: 'numeric' })} · ${completionTime(task)}`
                    : 'ปิดแล้ว · ไม่ระบุวันที่ปิด'
                  : task.dueDate
                    ? `กำหนดส่ง ${formatDate(task.dueDate)}`
                    : 'ยังไม่ระบุกำหนดส่ง'}
              </span>
            </span>
            <span className="task-history-state" data-done={task.done}>
              {task.done ? 'เสร็จแล้ว' : 'ยังเปิดอยู่'}
            </span>
            <ArrowUpRight size={15} />
          </button>
        )}
        empty={
          <EmptyState
            title="ไม่มีงานตรงช่วงและตัวกรองนี้"
            description={
              basis === 'undated'
                ? 'งานที่ระบุวันที่ปิดไว้จะดูได้ในมุมมองรายเดือนหรือรายปี'
                : 'ลองเปลี่ยนช่วงเวลา วันที่อ้างอิง หรือคำค้น'
            }
          />
        }
      />
    </section>
  )
}
