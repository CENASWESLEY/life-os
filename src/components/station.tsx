import { OverviewStudio, FocusSession, GoalSpotlight, GoalPlanning } from './studio-parts'
import { lazy, Suspense, useState } from 'react'
import { useCalendarDate } from '../hooks/use-calendar-date'
import {
  BookOpen,
  CircleCheck,
  Dumbbell,
  Flag,
  Plus,
  Utensils,
  Archive,
  CalendarClock,
  AlarmClock,
  Users,
} from 'lucide-react'
import type { AgendaEntry, Goal, LifeData, Meal, Note, Page, Task, Workout } from '../lib/model'
import type { EditorTarget } from './editors'
import type { HealthTarget } from './health'
import { agendaEntries, conflictingEntries, quadrants } from '../lib/model'
import { eisenhowerAnimals } from '../lib/eisenhower'
import { BackgroundPicture } from './appearance'
import { mealLabels } from '../lib/fitness'
import { totalReps, workoutTitle } from '../lib/health-insights'
import { HealthJournal } from './health-journal'
import { addDays, dateKey, formatDate, humanDuration, timeLabel, weekStart } from '../lib/dates'
import { Button, EmptyState, Progress, TaskRow } from './ui'
import { useBox } from '../hooks/use-box'
import { Panel, PagedList, ViewTabs } from './paging'
import { StoredPhoto } from './photo'
import { StationCalendar } from './station-calendar'
import { TaskTodayCard, TaskHistory } from './task-review'
import { taskCompletedDay } from '../lib/task-history'
const DailyJournal = lazy(() =>
  import('./daily-journal').then((module) => ({ default: module.DailyJournal })),
)
import type { AnnualReview, JournalEntry } from '../lib/model'

export type StationProps = {
  data: LifeData
  today: string
  page: Page
  onNavigate: (page: Page) => void
  onEdit: (target: EditorTarget) => void
  onHealth: (target: HealthTarget) => void
  onToggle: (id: string) => void
  onReview: () => void
  onDemo: () => void
  onJournal: (date: string) => void
  journalDate: string
  onSaveJournal: (entry: JournalEntry, expectedUpdatedAt: string) => boolean
  onSaveAnnualReview: (entry: AnnualReview, expectedUpdatedAt: string) => boolean
  onDeleteJournal: (entry: JournalEntry) => boolean
}
const titles: Record<Page, [string, string]> = {
  overview: ['ภาพรวมชีวิต', 'ทุกเรื่องสำคัญในมุมมองเดียว'],
  today: ['พื้นที่ของวันนี้', 'เลือกสิ่งสำคัญ แล้วให้เวลากับมัน'],
  tasks: ['งานของคุณ', 'จัดลำดับสิ่งที่ต้องทำ'],
  goals: ['เป้าหมายของคุณ', 'เดินหน้าในจังหวะของตัวเอง'],
  calendar: ['เวลาของคุณ', 'นัดหมายและเวลาที่กันไว้'],
  library: ['พื้นที่เก็บความคิด', 'โน้ต ความสนใจ และสิ่งที่อยากทำ'],
  exercise: ['ขยับในจังหวะของคุณ', 'เวลาและกิจกรรมที่ให้ร่างกาย'],
  food: ['อาหารในวันของคุณ', 'มื้ออาหารและภาพบันทึก'],
  journal: ['สมุดบันทึกชีวิต', 'เก็บวันนี้ไว้ แล้วกลับมาอ่านในวันข้างหน้า'],
}

/** Choose the bounded active-page composition and delegate record mutations to the app. */
export function Station(props: StationProps) {
  const { page, today, onEdit, onHealth } = props
  const [healthDate, setHealthDate] = useCalendarDate(today)
  const action =
    page === 'food'
      ? () => onHealth({ kind: 'meal', date: healthDate })
      : page === 'exercise'
        ? () => onHealth({ kind: 'workout', date: healthDate })
        : () =>
            onEdit({
              kind:
                page === 'goals'
                  ? 'goal'
                  : page === 'library'
                    ? 'note'
                    : page === 'calendar'
                      ? 'event'
                      : 'task',
            })
  return (
    <div className={`station station-${page}`}>
      <div className="station-title">
        <div>
          <h1>{titles[page][0]}</h1>
          <p>{titles[page][1]}</p>
        </div>
        <div className="station-title-actions">
          <time>
            {formatDate(today, {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </time>
          {page !== 'journal' && (
            <Button variant="primary" onClick={action}>
              <Plus size={16} />
              <span>
                {page === 'food'
                  ? 'บันทึกอาหาร'
                  : page === 'exercise'
                    ? 'บันทึกกิจกรรม'
                    : page === 'goals'
                      ? 'ตั้งเป้าหมาย'
                      : 'จดเพิ่ม'}
              </span>
            </Button>
          )}
        </div>
      </div>
      <div className="station-page-body">
        {page === 'journal' ? (
          <Suspense fallback={<p role="status">กำลังเปิดสมุดบันทึก…</p>}>
            <DailyJournal
              key={props.journalDate}
              data={props.data}
              today={today}
              initialDate={props.journalDate}
              onSave={props.onSaveJournal}
              onDelete={props.onDeleteJournal}
              onSaveAnnualReview={props.onSaveAnnualReview}
            />
          </Suspense>
        ) : page === 'overview' ? (
          <OverviewStation {...props} />
        ) : page === 'today' ? (
          <TodayStation {...props} />
        ) : page === 'tasks' ? (
          <TasksStation {...props} />
        ) : page === 'goals' ? (
          <GoalsStation {...props} />
        ) : page === 'library' ? (
          <LibraryStation {...props} />
        ) : page === 'exercise' || page === 'food' ? (
          <HealthJournal
            data={props.data}
            today={today}
            kind={page === 'food' ? 'meal' : 'workout'}
            onEdit={onHealth}
            onDateChange={setHealthDate}
          />
        ) : (
          <StationCalendar data={props.data} today={today} onEdit={onEdit} />
        )}
      </div>
    </div>
  )
}

function MiniStats({ data, today }: { data: LifeData; today: string }) {
  const workouts = data.workouts.filter(
    (item) => item.date >= weekStart(today) && item.date < addDays(weekStart(today), 7),
  )
  const values = [
    [CircleCheck, 'งานรอทำ', data.tasks.filter((task) => !task.done).length, 'งาน'],
    [Flag, 'เป้าหมาย', data.goals.filter((goal) => goal.current < goal.target).length, 'เป้าหมาย'],
    [Dumbbell, 'ขยับสัปดาห์นี้', workouts.length, 'บันทึก'],
    [Utensils, 'อาหารวันนี้', data.meals.filter((meal) => meal.date === today).length, 'รายการ'],
  ] as const
  return (
    <div className="station-stats">
      {values.map(([Icon, label, value, unit]) => (
        <div key={label}>
          <Icon size={18} />
          <span>
            {label}
            <strong>
              {value}
              <small>{unit}</small>
            </strong>
          </span>
        </div>
      ))}
    </div>
  )
}

function AgendaList({
  entries,
  date,
  onEdit,
  label = 'กำหนดการ',
}: {
  entries: AgendaEntry[]
  date?: string
  onEdit: StationProps['onEdit']
  label?: string
}) {
  const conflicts = conflictingEntries(entries),
    list = date ? entries.filter((entry) => entry.date === date) : entries
  return (
    <PagedList
      items={list}
      label={label}
      rowHeight={70}
      render={(entry) => (
        <button
          key={`${entry.source}-${entry.id}`}
          className={`station-agenda-row ${entry.goalId ? 'goal' : entry.source === 'task' ? 'task' : ''}`}
          onClick={() => onEdit({ kind: entry.source, id: entry.id })}
        >
          <span className="station-agenda-time">
            {!date && <small>{formatDate(entry.date)}</small>}
            {timeLabel(entry.start)}
          </span>
          <span className="station-agenda-title">
            <strong>{entry.title}</strong>
            <small>
              {timeLabel(entry.start)}–{timeLabel(entry.end)} ·{' '}
              {entry.goalId ? 'เวลาให้เป้าหมาย' : entry.source === 'task' ? 'เวลาทำงาน' : 'นัดหมาย'}
              {conflicts.has(entry.id) && <b> · เวลาซ้อนกัน</b>}
            </small>
          </span>
        </button>
      )}
      empty={<EmptyState title="ยังมีกำหนดการว่าง" description="เพิ่มนัดหมายหรือกันเวลาทำงานได้เสมอ" />}
    />
  )
}

function TasksList({
  items,
  props,
  label = 'งาน',
  quadrant,
}: {
  items: Task[]
  props: StationProps
  label?: string
  quadrant?: Task['quadrant']
}) {
  return (
    <PagedList
      key={label}
      items={items}
      rowHeight={64}
      label={label}
      render={(task) => (
        <TaskRow
          key={task.id}
          task={task}
          today={props.today}
          onToggle={props.onToggle}
          onEdit={(id) => props.onEdit({ kind: 'task', id })}
        />
      )}
      empty={
        <EmptyState
          title="ไม่มีงานในส่วนนี้"
          action="เพิ่มงาน"
          onAction={() => props.onEdit({ kind: 'task', date: props.today, quadrant })}
        />
      }
    />
  )
}

function GoalsList({
  goals,
  props,
  detailed = false,
  columns = 1,
  grid = false,
}: {
  goals: Goal[]
  props: StationProps
  detailed?: boolean
  columns?: number
  grid?: boolean
}) {
  return (
    <PagedList
      items={goals}
      rowHeight={detailed ? 158 : 76}
      columns={columns}
      rows={grid ? 2 : undefined}
      gap={grid ? 12 : 0}
      className={grid ? 'goal-grid-page' : ''}
      label="เป้าหมาย"
      render={(goal) => (
        <div key={goal.id} className="station-goal">
          <div className="station-goal-title">
            <button
              className="goal-title"
              onClick={() => props.onEdit({ kind: 'goal', id: goal.id })}
            >
              <strong>{goal.title}</strong>
            </button>
            <span>
              {goal.current}/{goal.target} {goal.unit}
            </span>
          </div>
          <Progress value={goal.current} max={goal.target} label={`ความคืบหน้า ${goal.title}`} />
          {detailed && <p>{goal.description || goal.area}</p>}
          <div className="station-goal-actions">
            <button onClick={() => props.onEdit({ kind: 'goal', id: goal.id })}>
              อัปเดตความคืบหน้า
            </button>
            <button
              onClick={() => props.onEdit({ kind: 'task', date: props.today, goalId: goal.id })}
            >
              เพิ่มงานให้เป้าหมาย
            </button>
          </div>
        </div>
      )}
      empty={
        <EmptyState
          title="ให้เป้าหมายมีที่อยู่"
          action="ตั้งเป้าหมายแรก"
          onAction={() => props.onEdit({ kind: 'goal' })}
        />
      }
    />
  )
}

function NotesList({
  notes,
  onEdit,
  cards = false,
  columns = 1,
}: {
  notes: Note[]
  onEdit: StationProps['onEdit']
  cards?: boolean
  columns?: number
}) {
  return (
    <PagedList
      items={notes}
      rowHeight={cards ? 190 : 86}
      columns={columns}
      label="บันทึก"
      render={(note) => (
        <button
          className={`station-note note-row ${cards ? 'note-card' : ''}`}
          key={note.id}
          onClick={() => onEdit({ kind: 'note', id: note.id })}
        >
          <BookOpen size={20} />
          <span>
            <strong className="note-title">{note.title}</strong>
            <small>{note.body.replaceAll('\n', ' ') || note.area}</small>
            <em>
              {note.kind === 'interest' ? 'สิ่งที่สนใจ' : note.kind === 'someday' ? 'สักวัน' : 'โน้ต'}
            </em>
          </span>
        </button>
      )}
      empty={
        <EmptyState
          title="ความคิดของคุณมีที่เก็บแล้ว"
          action="เขียนบันทึกแรก"
          onAction={() => onEdit({ kind: 'note' })}
        />
      }
    />
  )
}

function OverviewStation(props: StationProps) {
  const { data, today, onEdit, onNavigate } = props,
    [tab, setTab] = useState('summary')
  const entries = agendaEntries(data)
  const tasks = data.tasks.filter(
      (task) => !task.done && (task.plannedDate === today || task.dueDate === today),
    ),
    goals = data.goals.filter((goal) => goal.current < goal.target)
  const upcoming = entries.filter((entry) => entry.date >= today && entry.date <= addDays(today, 7))
  const options = [
    { value: 'summary', label: 'สรุปวันนี้' },
    { value: 'time', label: 'เวลาและงาน' },
    { value: 'goals', label: 'เป้าหมาย' },
    { value: 'health', label: 'ดูแลตัวเอง' },
    { value: 'journal', label: 'สมุดบันทึก' },
  ]
  return (
    <div className="station-layout overview-layout">
      <ViewTabs
        value={tab}
        options={options}
        onChange={(value) => (value === 'journal' ? props.onJournal(today) : setTab(value))}
        label="หมวดในภาพรวม"
      />
      {tab !== 'summary' && <MiniStats data={data} today={today} />}
      <div className={`overview-fixed-body ${tab === 'summary' ? 'is-summary' : ''}`}>
        {tab === 'summary' ? (
          <OverviewStudio
            data={data}
            today={today}
            onNavigate={onNavigate}
            onEdit={onEdit}
            onDemo={props.onDemo}
            onJournal={props.onJournal}
          >
            <TasksList items={tasks} props={props} />
          </OverviewStudio>
        ) : tab === 'time' ? (
          <div className="station-two-columns">
            <Panel title="งานวันนี้" count={tasks.length}>
              <TasksList items={tasks} props={props} />
            </Panel>
            <Panel title="รออยู่ใน 7 วันข้างหน้า" count={upcoming.length}>
              <AgendaList entries={upcoming} onEdit={onEdit} />
            </Panel>
          </div>
        ) : tab === 'goals' ? (
          <Panel title="เป้าหมายที่กำลังทำ" action="เปิดหน้าเป้าหมาย" onAction={() => onNavigate('goals')}>
            <GoalsList goals={goals} props={props} detailed />
          </Panel>
        ) : tab === 'health' ? (
          <HealthOverview props={props} />
        ) : null}
      </div>
      <div className="station-context-status">
        <span>ภาพรวม / {options.find((option) => option.value === tab)?.label}</span>
        <button onClick={props.onReview}>ทบทวนสัปดาห์</button>
      </div>
    </div>
  )
}

function TodayStation(props: StationProps) {
  const { data, today } = props,
    [tab, setTab] = useState('focus'),
    entries = agendaEntries(data)
  const tasks = data.tasks
    .filter((task) => task.plannedDate === today || task.dueDate === today)
    .sort((a, b) => Number(a.done) - Number(b.done))
  const overdue = data.tasks.filter((task) => !task.done && task.dueDate && task.dueDate < today)
  const empty =
    !data.tasks.length && !data.events.length && !data.goals.length && !data.notes.length
  return (
    <div className={`today-layout ${tab === 'timer' ? 'is-timer-view' : ''}`}>
      {tab !== 'timer' && (
        <aside className="daily-rail">
          <FocusSession />
          <div className="daily-rail-note">
            <span>{formatDate(today, { weekday: 'long' })}</span>
            <strong>{formatDate(today, { day: 'numeric' })}</strong>
            <p>
              จัดพื้นที่ให้วันของคุณ
              <br />
              แล้วค่อยเดินไปทีละเรื่อง
            </p>
          </div>
        </aside>
      )}
      <div className="station-layout today-content">
        <ViewTabs
          value={tab}
          options={[
            { value: 'focus', label: 'สิ่งสำคัญวันนี้' },
            { value: 'agenda', label: 'กำหนดการ' },
            { value: 'overdue', label: `เลยกำหนด (${overdue.length})` },
            { value: 'timer', label: 'จับเวลาโฟกัส' },
          ]}
          onChange={setTab}
          label="หมวดของวันนี้"
        />
        {empty && tab !== 'timer' && (
          <div className="station-welcome">
            <span>มีพื้นที่ให้สิ่งสำคัญของคุณ</span>
            <div>
              <Button variant="primary" onClick={() => props.onEdit({ kind: 'task' })}>
                จดเรื่องแรก
              </Button>
              <button className="text-button" onClick={props.onDemo}>
                ลองข้อมูลตัวอย่าง
              </button>
            </div>
          </div>
        )}
        <div className={`station-fill ${tab === 'focus' ? 'today-fixed-board' : ''}`}>
          {tab === 'timer' ? (
            <div className="focus-session-full">
              <FocusSession />
            </div>
          ) : tab === 'focus' ? (
            <>
              <Panel
                title="เลือกทำในวันนี้"
                count={tasks.length}
                action="เพิ่มงานวันนี้"
                onAction={() => props.onEdit({ kind: 'task', date: today })}
              >
                <TasksList items={tasks} props={props} />
              </Panel>
              <Panel title="จังหวะของวัน" action="ปฏิทิน" onAction={() => props.onNavigate('calendar')}>
                <AgendaList entries={entries} date={today} onEdit={props.onEdit} />
              </Panel>
            </>
          ) : tab === 'agenda' ? (
            <Panel
              title="นัดหมายและเวลาทำงาน"
              action="เพิ่มนัดหมาย"
              onAction={() => props.onEdit({ kind: 'event', date: today })}
            >
              <AgendaList entries={entries} date={today} onEdit={props.onEdit} />
            </Panel>
          ) : (
            <Panel title="งานเลยกำหนดที่รอทบทวน">
              <TasksList items={overdue} props={props} />
            </Panel>
          )}
        </div>
        <div className="station-context-status">
          <span>
            {tasks.filter((task) => task.done).length}/{tasks.length} งานวันนี้เสร็จแล้ว
          </span>
          <button onClick={props.onReview}>ทบทวนสัปดาห์</button>
        </div>
      </div>
    </div>
  )
}

function TasksStation(props: StationProps) {
  const [view, setView] = useState('matrix'),
    [filter, setFilter] = useState('active'),
    [mobilePane, setMobilePane] = useState('matrix'),
    [reviewCompleted, setReviewCompleted] = useState(false)
  const { tasks } = props.data,
    inbox = tasks.filter((task) => task.quadrant === 'inbox' && !task.done)
  const filtered = tasks.filter((task) =>
    filter === 'done'
      ? task.done
      : !task.done &&
        (filter === 'today'
          ? task.plannedDate === props.today || task.dueDate === props.today
          : filter === 'overdue'
            ? !!task.dueDate && task.dueDate < props.today
            : true),
  )
  return (
    <div className={`station-layout ${view === 'matrix' ? 'matrix-themed' : ''}`}>
      <div className="station-tab-and-filter">
        <ViewTabs
          value={view}
          options={[
            { value: 'matrix', label: 'Eisenhower' },
            { value: 'list', label: 'รายการ' },
            { value: 'inbox', label: `Inbox (${inbox.length})` },
          ]}
          onChange={setView}
          label="มุมมองงาน"
        />
        {view !== 'list' && (
          <label className="station-filter">
            <span className="sr-only">กรองงาน</span>
            <select value={filter} onChange={(event) => setFilter(event.target.value)}>
              <option value="active">ยังไม่เสร็จ</option>
              <option value="today">วันนี้</option>
              <option value="overdue">เลยกำหนด</option>
              <option value="done">เสร็จแล้ว</option>
            </select>
          </label>
        )}
      </div>
      {view === 'matrix' && (
        <div className="task-mobile-panes" role="group" aria-label="พื้นที่งาน">
          <button
            type="button"
            aria-pressed={mobilePane === 'matrix'}
            onClick={() => setMobilePane('matrix')}
          >
            จัดลำดับ
          </button>
          <button
            type="button"
            aria-pressed={mobilePane === 'today'}
            onClick={() => setMobilePane('today')}
          >
            วันนี้เสร็จ {tasks.filter((task) => taskCompletedDay(task) === props.today).length}
          </button>
        </div>
      )}
      <div
        className={`station-fill ${view === 'matrix' ? 'task-workbench' : ''}`}
        data-pane={mobilePane}
      >
        {view === 'matrix' ? (
          <>
            <TaskTodayCard
              props={props}
              onHistory={() => {
                setReviewCompleted(true)
                setView('list')
              }}
            />
            <div className="station-matrix task-priority-grid">
              {quadrants.map((item) => (
                <Panel
                  key={item.id}
                  title={item.title}
                  icon={
                    item.id === 'do' ? (
                      <AlarmClock size={18} />
                    ) : item.id === 'schedule' ? (
                      <CalendarClock size={18} />
                    ) : item.id === 'delegate' ? (
                      <Users size={18} />
                    ) : (
                      <Archive size={18} />
                    )
                  }
                  count={filtered.filter((task) => task.quadrant === item.id).length}
                  className={`matrix-${item.tone} matrix-illustrated matrix-animal-${item.id}`}
                >
                  <span className="matrix-card-aura" aria-hidden="true">
                    <i />
                    <i />
                  </span>
                  <BackgroundPicture
                    preferences={props.data.preferences}
                    slot={`matrix-${item.id}`}
                    fallback={`${import.meta.env.BASE_URL}images/eisenhower/${eisenhowerAnimals[item.id].image}.webp`}
                    className="matrix-animal-art"
                  />
                  <div className="matrix-workarea">
                    <p className="matrix-intent">{item.action}</p>
                    <TasksList
                      items={filtered.filter((task) => task.quadrant === item.id)}
                      props={props}
                      label={item.title}
                      quadrant={item.id}
                    />
                  </div>
                </Panel>
              ))}
            </div>
          </>
        ) : view === 'list' ? (
          <TaskHistory props={props} initiallyCompleted={reviewCompleted} />
        ) : (
          <Panel title={view === 'inbox' ? 'จดไว้ก่อน แล้วค่อยจัด' : 'รายการงาน'}>
            <TasksList
              items={
                view === 'inbox' ? filtered.filter((task) => task.quadrant === 'inbox') : filtered
              }
              props={props}
              label={view}
            />
          </Panel>
        )}
      </div>
      <div className="station-context-status">
        <span>
          {view === 'list' ? 'ย้อนดูงานตามวันที่สร้างและวันที่ปิด' : `${filtered.length} งานในตัวกรองนี้`}
        </span>
        <button
          onClick={() => {
            setFilter('active')
            setView('inbox')
          }}
        >
          เปิด Inbox · {inbox.length}
        </button>
      </div>
    </div>
  )
}

function GoalsStation(props: StationProps) {
  const [tab, setTab] = useState('active'),
    goals = props.data.goals.filter((goal) =>
      tab === 'active' ? goal.current < goal.target : goal.current >= goal.target,
    )
  const { ref, width, height } = useBox<HTMLDivElement>()
  const grid = width >= 850 && height >= 520
  return (
    <div className="station-layout goals-layout" ref={ref}>
      <ViewTabs
        value={tab}
        options={[
          { value: 'active', label: 'กำลังเดินทาง' },
          { value: 'done', label: 'ไปถึงแล้ว' },
        ]}
        onChange={setTab}
        label="สถานะเป้าหมาย"
      />
      <div className="goal-gallery">
        <GoalSpotlight goal={goals[0]} onEdit={props.onEdit} />
        <div className="goal-gallery-content">
          <Panel
            title={tab === 'active' ? 'เป้าหมายที่กำลังทำ' : 'เป้าหมายที่บรรลุแล้ว'}
            count={goals.length}
          >
            <GoalsList
              key={tab}
              goals={goals}
              props={props}
              detailed
              columns={grid ? 2 : 1}
              grid={grid}
            />
          </Panel>
          <GoalPlanning data={props.data} today={props.today} onEdit={props.onEdit} />
        </div>
      </div>
    </div>
  )
}

function LibraryStation(props: StationProps) {
  const [tab, setTab] = useState('all'),
    [query, setQuery] = useState('')
  const notes = [...props.data.notes]
    .filter(
      (note) =>
        (tab === 'all' || note.kind === tab) &&
        `${note.title} ${note.body}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const { ref, width } = useBox<HTMLDivElement>()
  return (
    <div className="station-layout library-layout" ref={ref}>
      <ViewTabs
        value={tab}
        options={[
          { value: 'all', label: 'ทั้งหมด' },
          { value: 'note', label: 'โน้ต' },
          { value: 'interest', label: 'สิ่งที่สนใจ' },
          { value: 'someday', label: 'สักวัน' },
        ]}
        onChange={setTab}
        label="ประเภทบันทึก"
      />
      <div className="library-desk">
        <aside className="library-index">
          <BookOpen size={32} />
          <h2>
            ห้องของ
            <br />
            ความคิด
          </h2>
          <p>
            เก็บไว้ อ่านต่อ
            <br />
            หรือเริ่มลงมือทำ
          </p>
          <div>
            {[
              ['note', 'บันทึก'],
              ['interest', 'สิ่งที่สนใจ'],
              ['someday', 'สักวันอยากทำ'],
            ].map(([value, label]) => (
              <button
                type="button"
                key={value}
                onClick={() => setTab(value)}
                aria-pressed={tab === value}
              >
                <span>{label}</span>
                <strong>{props.data.notes.filter((note) => note.kind === value).length}</strong>
              </button>
            ))}
          </div>
          <Button onClick={() => props.onEdit({ kind: 'note' })}>
            <Plus size={15} />
            เขียนความคิดใหม่
          </Button>
        </aside>
        <div className="library-canvas">
          <label className="station-search">
            <span className="sr-only">ค้นหาในคลัง</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="ค้นหาความคิดที่เก็บไว้…"
            />
          </label>
          <Panel title="คลังของคุณ" count={notes.length}>
            <NotesList
              key={`${tab}-${query}`}
              notes={notes}
              onEdit={props.onEdit}
              cards
              columns={width >= 1050 ? 2 : 1}
            />
          </Panel>
        </div>
      </div>
    </div>
  )
}

function WorkoutList({ items, onEdit }: { items: Workout[]; onEdit: StationProps['onHealth'] }) {
  return (
    <PagedList
      items={items}
      rowHeight={88}
      label="กิจกรรม"
      render={(workout) => (
        <button
          className="station-workout workout-row"
          key={workout.id}
          onClick={() => onEdit({ kind: 'workout', id: workout.id })}
        >
          <Dumbbell size={22} />
          <span>
            <strong>{workoutTitle(workout)}</strong>
            <small>
              {workout.sets.length
                ? workout.sets.length + ' เซ็ต · ' + totalReps(workout) + ' ครั้ง'
                : workout.duration
                  ? humanDuration(workout.duration)
                  : 'จดกิจกรรมไว้แล้ว'}
            </small>
          </span>
          <b className="workout-energy">
            {totalReps(workout) || '—'}
            <small>ครั้ง</small>
          </b>
        </button>
      )}
      empty={
        <EmptyState
          title="วันนี้ได้ขยับแบบไหนบ้าง"
          action="บันทึกกิจกรรมแรก"
          onAction={() => onEdit({ kind: 'workout', date: dateKey() })}
        />
      }
    />
  )
}

function MealList({ items, onEdit }: { items: Meal[]; onEdit: StationProps['onHealth'] }) {
  return (
    <PagedList
      items={items}
      rowHeight={96}
      label="อาหาร"
      render={(meal) => (
        <button
          className="station-meal meal-item"
          key={meal.id}
          onClick={() => onEdit({ kind: 'meal', id: meal.id })}
        >
          {meal.photoId ? (
            <StoredPhoto className="meal-photo" id={meal.photoId} alt={`อาหาร ${meal.title}`} />
          ) : (
            <span className="meal-photo meal-no-photo">
              <Utensils size={24} />
            </span>
          )}
          <span>
            <strong>{meal.title}</strong>
            <small>
              {mealLabels[meal.mealType]} ·{' '}
              {meal.calories === null ? 'ยังไม่ระบุแคลอรี' : `${meal.calories} kcal`}
            </small>
            <em>{meal.notes}</em>
          </span>
        </button>
      )}
      empty={
        <EmptyState
          title="เก็บมื้ออาหารของคุณ"
          action="บันทึกอาหารมื้อแรก"
          onAction={() => onEdit({ kind: 'meal', date: dateKey() })}
        />
      }
    />
  )
}

function HealthOverview({ props }: { props: StationProps }) {
  return (
    <div className="station-two-columns">
      <Panel title="กิจกรรมวันนี้" action="ดูทั้งหมด" onAction={() => props.onNavigate('exercise')}>
        <WorkoutList
          items={props.data.workouts.filter((item) => item.date === props.today)}
          onEdit={props.onHealth}
        />
      </Panel>
      <Panel title="อาหารวันนี้" action="ดูทั้งหมด" onAction={() => props.onNavigate('food')}>
        <MealList
          items={props.data.meals.filter((item) => item.date === props.today)}
          onEdit={props.onHealth}
        />
      </Panel>
    </div>
  )
}
