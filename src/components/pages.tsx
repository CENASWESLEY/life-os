import { useState } from 'react'
import {
  BookOpen,
  CalendarDays,
  FileText,
  Flag,
  Lightbulb,
  Plus,
  Bookmark,
  CircleCheck,
  Clock3,
  Check,
} from 'lucide-react'
import type { AgendaEntry, Goal, LifeData, Note, Page, Task } from '../lib/model'
import type { EditorTarget } from './editors'
import { agendaEntries, conflictingEntries, quadrants } from '../lib/model'
import { addDays, dateKey, formatDate, humanDuration, parseDate, weekStart } from '../lib/dates'
import {
  Agenda,
  Button,
  EmptyState,
  PageHeading,
  Progress,
  SectionHeading,
  Segmented,
  TaskRow,
} from './ui'

export type PageProps = {
  data: LifeData
  today: string
  onEdit: (target: EditorTarget) => void
  onToggle: (id: string) => void
  onNavigate: (page: Page) => void
  onReview: () => void
  onDemo: () => void
}

/** Retain the legacy Today composition; active navigation redirects its route to overview. */
export function TodayPage({
  data,
  today,
  onEdit,
  onToggle,
  onNavigate,
  onReview,
  onDemo,
}: PageProps) {
  const entries = agendaEntries(data),
    conflicts = conflictingEntries(entries)
  const todaysTasks = data.tasks.filter(
    (task) => task.plannedDate === today || task.dueDate === today,
  )
  const rank = { do: 0, schedule: 1, delegate: 2, inbox: 3, eliminate: 4 }
  const focus = [...todaysTasks].sort(
    (a, b) => Number(a.done) - Number(b.done) || rank[a.quadrant] - rank[b.quadrant],
  )
  const overdue = data.tasks.filter(
    (task) => !task.done && task.dueDate && task.dueDate < today && task.plannedDate !== today,
  )
  const appointments = data.events.filter((event) => event.date === today).length
  const goalMinutes = data.tasks
    .filter((task) => task.plannedDate === today && task.startTime && task.goalId)
    .reduce((sum, task) => sum + task.duration, 0)
  const empty =
    !data.tasks.length && !data.goals.length && !data.notes.length && !data.events.length
  const featuredGoal = data.goals.find((goal) => goal.current < goal.target)
  const openEntry = (entry: AgendaEntry) => onEdit({ kind: entry.source, id: entry.id })
  return (
    <>
      <PageHeading
        title="พื้นที่ของวันนี้"
        subtitle={formatDate(today, {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })}
      >
        <div className="date-seal">
          {parseDate(today).getDate()}
          <span>{new Intl.DateTimeFormat('en', { month: 'long' }).format(parseDate(today))}</span>
        </div>
      </PageHeading>
      {empty && (
        <div className="welcome-panel">
          <div>
            <h2>มีพื้นที่ให้สิ่งสำคัญของคุณ</h2>
            <p>จดสิ่งที่นึกได้ วางแผนวันของคุณ แล้วค่อย ๆ ให้เวลากับเป้าหมาย</p>
          </div>
          <div className="welcome-actions">
            <Button variant="primary" onClick={() => onEdit({ kind: 'task' })}>
              <Plus size={17} />
              จดเรื่องแรก
            </Button>
            <Button variant="quiet" onClick={onDemo}>
              ลองข้อมูลตัวอย่าง
            </Button>
          </div>
        </div>
      )}
      <div className="today-summary">
        <span>
          <CircleCheck size={16} />
          {todaysTasks.length} งานวันนี้ · เสร็จ {todaysTasks.filter((task) => task.done).length}
        </span>
        <span>
          <CalendarDays size={16} />
          {appointments} นัดหมาย
        </span>
        <span>
          <Flag size={16} />
          {humanDuration(goalMinutes)}ให้เป้าหมาย
        </span>
      </div>
      <div className="today-grid">
        <section className="focus-section">
          <SectionHeading
            title="สิ่งสำคัญวันนี้"
            action="งานทั้งหมด"
            onAction={() => onNavigate('tasks')}
          />
          <p className="section-caption">เลือกทำสิ่งที่มีความหมายกับวันนี้</p>
          {focus.length ? (
            focus.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                today={today}
                onToggle={onToggle}
                onEdit={(id) => onEdit({ kind: 'task', id })}
              />
            ))
          ) : (
            <EmptyState
              title="วันนี้อยากให้เวลากับอะไร"
              description="เลือกงานที่ตั้งใจทำวันนี้ แล้วค่อยกำหนดเวลาที่เหมาะกับคุณ"
              action="เพิ่มงานวันนี้"
              onAction={() => onEdit({ kind: 'task', date: today })}
            />
          )}
          <button className="add-row" onClick={() => onEdit({ kind: 'task' })}>
            <Plus size={17} />
            จดสิ่งที่นึกได้
          </button>
          {featuredGoal ? (
            <GoalCallout
              goal={featuredGoal}
              data={data}
              today={today}
              onClick={() => onNavigate('goals')}
            />
          ) : (
            !empty && (
              <div className="goal-callout">
                <h3>ให้สิ่งที่อยากทำมีที่อยู่</h3>
                <p>ตั้งเป้าหมาย แล้วค่อยแตกเป็นงานเล็ก ๆ ที่ลงมือได้</p>
                <button className="text-button" onClick={() => onEdit({ kind: 'goal' })}>
                  ตั้งเป้าหมาย
                </button>
              </div>
            )
          )}
          {!!overdue.length && (
            <details className="overdue-section">
              <summary>{overdue.length} งานเลยกำหนดที่รอทบทวน</summary>
              {overdue.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  today={today}
                  onToggle={onToggle}
                  onEdit={(id) => onEdit({ kind: 'task', id })}
                />
              ))}
            </details>
          )}
        </section>
        <section className="today-agenda">
          <SectionHeading
            title="จังหวะของวัน"
            action="ปฏิทิน"
            onAction={() => onNavigate('calendar')}
          />
          <p className="section-caption">นัดหมายและเวลาที่ตั้งใจเก็บไว้</p>
          <Agenda
            entries={entries}
            conflicts={conflicts}
            onOpen={openEntry}
            date={today}
            onAdd={() => onEdit({ kind: 'event', date: today })}
          />
        </section>
      </div>
      <button className="review-invitation" onClick={onReview}>
        <BookOpen size={18} />
        <span>
          <strong>ทบทวนสัปดาห์ของคุณ</strong>
          <small>เคลียร์สิ่งค้าง แล้วเลือกสิ่งสำคัญสำหรับสัปดาห์หน้า</small>
        </span>
        <span className="review-label">เปิดทบทวน</span>
      </button>
    </>
  )
}

function GoalCallout({
  goal,
  data,
  today,
  onClick,
}: {
  goal: Goal
  data: LifeData
  today: string
  onClick: () => void
}) {
  const start = weekStart(today),
    end = addDays(start, 7)
  const planned = data.tasks
    .filter(
      (task) =>
        task.goalId === goal.id &&
        task.startTime &&
        task.plannedDate >= start &&
        task.plannedDate < end,
    )
    .reduce((sum, task) => sum + task.duration, 0)
  return (
    <div className="goal-callout">
      <h3>ค่อย ๆ เข้าใกล้สิ่งที่อยากเป็น</h3>
      <p>
        {goal.title}
        <br />
        สัปดาห์นี้กันเวลาแล้ว {planned}
        {goal.weeklyMinutes ? ` จาก ${goal.weeklyMinutes}` : ''} นาที
      </p>
      {goal.weeklyMinutes > 0 && (
        <Progress value={planned} max={goal.weeklyMinutes} label={`เวลาที่กันไว้สำหรับ ${goal.title}`} />
      )}
      <button className="text-button" onClick={onClick}>
        ดูเป้าหมายของคุณ
      </button>
    </div>
  )
}

/** Render the legacy task composition; active task routing uses the bounded Station workspace. */
export function TasksPage({ data, today, onEdit, onToggle }: PageProps) {
  const [view, setView] = useState<'matrix' | 'list' | 'inbox'>('matrix'),
    [filter, setFilter] = useState<'active' | 'today' | 'overdue' | 'done'>('active')
  const inboxCount = data.tasks.filter((task) => !task.done && task.quadrant === 'inbox').length
  const filtered = data.tasks.filter((task) =>
    filter === 'done'
      ? task.done
      : !task.done &&
        (filter === 'today'
          ? task.plannedDate === today || task.dueDate === today
          : filter === 'overdue'
            ? !!task.dueDate && task.dueDate < today
            : true),
  )
  const taskRows = (tasks: Task[]) =>
    tasks.map((task) => (
      <TaskRow
        key={task.id}
        task={task}
        today={today}
        onToggle={onToggle}
        onEdit={(id) => onEdit({ kind: 'task', id })}
      />
    ))
  return (
    <>
      <PageHeading title="งานของคุณ" subtitle="จัดความสำคัญ แล้วให้เวลากับสิ่งที่เลือก">
        <Button variant="primary" onClick={() => onEdit({ kind: 'task' })}>
          <Plus size={17} />
          <span className="desktop-label">เพิ่มงาน</span>
        </Button>
      </PageHeading>
      <div className="page-toolbar">
        <Segmented
          label="มุมมองงาน"
          value={view}
          onChange={setView}
          options={[
            { value: 'matrix', label: 'Eisenhower' },
            { value: 'list', label: 'รายการ' },
            { value: 'inbox', label: `Inbox (${inboxCount})` },
          ]}
        />
        <label className="filter-select">
          <span className="sr-only">กรองงาน</span>
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value as typeof filter)}
          >
            <option value="active">ยังไม่เสร็จ</option>
            <option value="today">วันนี้</option>
            <option value="overdue">เลยกำหนด</option>
            <option value="done">เสร็จแล้ว</option>
          </select>
        </label>
      </div>
      {view === 'matrix' ? (
        <>
          <div className="inbox-notice">
            <span>{inboxCount} งานยังไม่จัดประเภท</span>
            <button
              className="text-button"
              onClick={() => {
                setFilter('active')
                setView('inbox')
              }}
            >
              เปิด Inbox
            </button>
          </div>
          <div className="matrix-grid">
            {quadrants.map((quadrant) => {
              const tasks = filtered.filter((task) => task.quadrant === quadrant.id)
              return (
                <section className={`quadrant quadrant-${quadrant.tone}`} key={quadrant.id}>
                  <div className="section-heading">
                    <h2>{quadrant.title}</h2>
                    <span className="count">{tasks.length}</span>
                  </div>
                  <p className="quadrant-hint">{quadrant.action}</p>
                  {tasks.length ? taskRows(tasks) : <p className="quadrant-empty">ไม่มีงานในกลุ่มนี้</p>}
                </section>
              )
            })}
          </div>
          <p className="form-hint">แตะงานเพื่อเปลี่ยนกลุ่มหรือกันเวลา งานเดียวกันจะแสดงในรายการและปฏิทินด้วย</p>
        </>
      ) : (
        <>
          <div className="task-list">
            {(view === 'inbox' ? filtered.filter((task) => task.quadrant === 'inbox') : filtered)
              .length ? (
              taskRows(
                view === 'inbox' ? filtered.filter((task) => task.quadrant === 'inbox') : filtered,
              )
            ) : (
              <EmptyState
                title={
                  view === 'inbox'
                    ? 'Inbox ว่างแล้ว'
                    : filter === 'done'
                      ? 'ยังไม่มีงานที่เสร็จ'
                      : 'ไม่มีงานในมุมมองนี้'
                }
                description={
                  view === 'inbox'
                    ? 'จดไว้ก่อนได้เสมอ แล้วค่อยจัดความสำคัญเมื่อพร้อม'
                    : 'ลองเปลี่ยนตัวกรอง หรือเพิ่มสิ่งที่ตั้งใจจะทำ'
                }
                action={filter !== 'done' ? 'เพิ่มงาน' : undefined}
                onAction={() => onEdit({ kind: 'task' })}
              />
            )}
          </div>
        </>
      )}
    </>
  )
}

/** Render the legacy goal composition retained alongside the Station workspace. */
export function GoalsPage({ data, today, onEdit }: PageProps) {
  const [filter, setFilter] = useState<'active' | 'done'>('active')
  const goals = data.goals.filter((goal) =>
    filter === 'done' ? goal.current >= goal.target : goal.current < goal.target,
  )
  const start = weekStart(today),
    end = addDays(start, 7)
  return (
    <>
      <PageHeading title="เป้าหมายของคุณ" subtitle="ให้สิ่งที่สำคัญ มีที่อยู่ในสัปดาห์นี้">
        <Button variant="primary" onClick={() => onEdit({ kind: 'goal' })}>
          <Plus size={17} />
          <span className="desktop-label">ตั้งเป้าหมาย</span>
        </Button>
      </PageHeading>
      <div className="page-toolbar">
        <Segmented
          label="สถานะเป้าหมาย"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'active', label: 'กำลังเดินทาง' },
            { value: 'done', label: 'ไปถึงแล้ว' },
          ]}
        />
      </div>
      <div className="goal-list">
        {goals.map((goal) => {
          const linked = data.tasks.filter((task) => task.goalId === goal.id),
            next = linked
              .filter((task) => !task.done && task.startTime && task.plannedDate >= today)
              .sort((a, b) =>
                (a.plannedDate + a.startTime).localeCompare(b.plannedDate + b.startTime),
              )[0]
          const planned = linked
            .filter((task) => task.startTime && task.plannedDate >= start && task.plannedDate < end)
            .reduce((sum, task) => sum + task.duration, 0)
          return (
            <section className="goal-item" key={goal.id}>
              <div className="goal-heading">
                <button
                  className="goal-title"
                  onClick={() => onEdit({ kind: 'goal', id: goal.id })}
                >
                  <h2>{goal.title}</h2>
                </button>
                <span className="pill">
                  {goal.current >= goal.target ? <Check size={12} /> : null}
                  {goal.area}
                </span>
              </div>
              <p className="goal-description">{goal.description}</p>
              <div className="goal-progress-label">
                <span>
                  {goal.deadline
                    ? `ภายใน ${formatDate(goal.deadline, { day: 'numeric', month: 'short', year: 'numeric' })}`
                    : 'ก้าวไปในจังหวะของคุณ'}
                </span>
                <strong>
                  {goal.current} / {goal.target} {goal.unit}
                </strong>
              </div>
              <Progress value={goal.current} max={goal.target} label={`ความคืบหน้า ${goal.title}`} />
              <div className="goal-schedule">
                <span>
                  <Clock3 size={15} />
                  สัปดาห์นี้ {planned}
                  {goal.weeklyMinutes > 0 ? ` / ${goal.weeklyMinutes}` : ''} นาที
                </span>
                <button
                  className="text-button"
                  onClick={() => onEdit({ kind: 'goal', id: goal.id })}
                >
                  อัปเดตความคืบหน้า
                </button>
              </div>
              <div className="goal-next">
                <span>
                  {next
                    ? `เวลาถัดไป · ${formatDate(next.plannedDate)} ${next.startTime}`
                    : 'ยังไม่ได้กันเวลาครั้งถัดไป'}
                </span>
                <button
                  className="text-button"
                  onClick={() => onEdit({ kind: 'task', date: today, goalId: goal.id })}
                >
                  <Plus size={15} />
                  เพิ่มงานให้เป้าหมาย
                </button>
              </div>
              {linked.length > 0 && (
                <details className="goal-tasks">
                  <summary>
                    {linked.filter((task) => task.done).length} / {linked.length} งานที่เกี่ยวข้องเสร็จแล้ว
                  </summary>
                  {linked.map((task) => (
                    <button
                      key={task.id}
                      className="linked-task"
                      onClick={() => onEdit({ kind: 'task', id: task.id })}
                    >
                      <span>
                        {task.done ? <CircleCheck size={16} /> : <Flag size={16} />}
                        {task.title}
                      </span>
                      <small>
                        {task.plannedDate ? formatDate(task.plannedDate) : 'ยังไม่กำหนดวัน'}
                      </small>
                    </button>
                  ))}
                </details>
              )}
            </section>
          )
        })}
      </div>
      {!goals.length && (
        <EmptyState
          title={filter === 'done' ? 'ยังมีการเดินทางรออยู่' : 'อยากให้ชีวิตมีอะไรเพิ่มขึ้น'}
          description={
            filter === 'done'
              ? 'เป้าหมายที่บรรลุแล้วจะอยู่ตรงนี้'
              : 'เริ่มจากผลลัพธ์เล็ก ๆ ที่อยากเห็น แล้วกันเวลาให้มัน'
          }
          action={filter === 'active' ? 'ตั้งเป้าหมายแรก' : undefined}
          onAction={() => onEdit({ kind: 'goal' })}
        />
      )}
    </>
  )
}

/** Retain the legacy note/library composition without adding it back to active navigation. */
export function LibraryPage({ data, onEdit }: PageProps) {
  const [filter, setFilter] = useState<'all' | Note['kind']>('all'),
    [query, setQuery] = useState('')
  const labels = { note: 'โน้ต', interest: 'สิ่งที่สนใจ', someday: 'สักวันอยากทำ' }
  const notes = [...data.notes]
    .filter(
      (note) =>
        (filter === 'all' || note.kind === filter) &&
        `${note.title} ${note.body}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  return (
    <>
      <PageHeading title="พื้นที่เก็บความคิด" subtitle="สิ่งที่อยากจำ สิ่งที่สนใจ และสิ่งที่ยังไม่ต้องรีบทำ">
        <Button variant="primary" onClick={() => onEdit({ kind: 'note' })}>
          <Plus size={17} />
          <span className="desktop-label">จดเพิ่ม</span>
        </Button>
      </PageHeading>
      <div className="page-toolbar">
        <Segmented
          label="ประเภทบันทึก"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'ทั้งหมด' },
            { value: 'note', label: 'โน้ต' },
            { value: 'interest', label: 'สิ่งที่สนใจ' },
            { value: 'someday', label: 'สักวัน' },
          ]}
        />
      </div>
      <label className="library-search">
        <span className="sr-only">ค้นหาในคลัง</span>
        <input
          type="search"
          placeholder="ค้นหาความคิดที่เก็บไว้…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <div className="note-list">
        {notes.map((note) => {
          const Icon =
            note.kind === 'interest' ? Lightbulb : note.kind === 'someday' ? Bookmark : FileText
          return (
            <button
              key={note.id}
              className="note-row"
              onClick={() => onEdit({ kind: 'note', id: note.id })}
            >
              <span className="note-icon">
                <Icon size={21} />
              </span>
              <span className="note-summary">
                <span className="note-title">{note.title}</span>
                <span className="note-preview">
                  {note.body.replaceAll('\n', ' ').slice(0, 110) || 'ยังไม่มีรายละเอียดเพิ่มเติม'}
                </span>
                <span className="note-meta">
                  {labels[note.kind]} · {note.area} ·{' '}
                  {formatDate(dateKey(new Date(note.updatedAt)))}
                </span>
              </span>
            </button>
          )
        })}
      </div>
      {!notes.length && (
        <EmptyState
          title={query ? 'ยังไม่พบสิ่งที่ค้นหา' : 'ความคิดของคุณมีที่เก็บแล้ว'}
          description={
            query ? 'ลองใช้คำอื่น หรือเปลี่ยนประเภทบันทึก' : 'จดโน้ต เก็บความสนใจ และสิ่งที่อยากทำในวันข้างหน้า'
          }
          action={query ? undefined : 'เขียนบันทึกแรก'}
          onAction={() => onEdit({ kind: 'note' })}
        />
      )}
    </>
  )
}
