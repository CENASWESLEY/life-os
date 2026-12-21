import { useEffect, useId, useRef } from 'react'
import { Check, Plus, X } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Task, AgendaEntry } from '../lib/model'
import { formatDate, humanDuration, timeLabel } from '../lib/dates'

/** Render a themed button with safe non-submit defaults unless a submit type is explicitly supplied. */
export function Button({
  children,
  onClick,
  variant = 'secondary',
  className = '',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'quiet' | 'danger'
}) {
  return (
    <button
      type="button"
      {...props}
      onClick={onClick}
      className={`button button-${variant} ${className}`}
    >
      {children}
    </button>
  )
}

/** Keep a stale editor's draft visible until the user explicitly opens the latest record. */
export function EditorChangeNotice({ onReload }: { onReload: () => void }) {
  return (
    <div className="editor-change-notice" role="alert">
      <p>รายการนี้ถูกแก้ไขหรือลบจากอีกหน้าต่างหรือเครื่อง คัดลอกสิ่งที่เขียนไว้ก่อนเปิดฉบับล่าสุด</p>
      <Button onClick={onReload}>เปิดรายการล่าสุด</Button>
    </div>
  )
}

/** Render the shared page heading and optional primary action. */
export function PageHeading({
  title,
  subtitle,
  children,
}: {
  title: string
  subtitle: string
  children?: ReactNode
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        <p className="subtitle">{subtitle}</p>
      </div>
      {children}
    </div>
  )
}

/** Render a section title with optional secondary content. */
export function SectionHeading({
  title,
  action,
  onAction,
}: {
  title: string
  action?: string
  onAction?: () => void
}) {
  return (
    <div className="section-heading">
      <h2>{title}</h2>
      {action && (
        <button className="text-button" onClick={onAction}>
          {action}
        </button>
      )}
    </div>
  )
}

/** Explain an empty collection and expose its relevant next action. */
export function EmptyState({
  title,
  description,
  action,
  onAction,
}: {
  title: string
  description?: string
  action?: string
  onAction?: () => void
}) {
  return (
    <div className="empty-state">
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action && (
        <Button onClick={onAction}>
          <Plus size={16} />
          {action}
        </Button>
      )}
    </div>
  )
}

/** Render accessible progress values while keeping the visual fill bounded. */
export function Progress({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <div
      className="progress-track"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
    >
      <span style={{ width: `${Math.min(100, Math.max(0, (value / max) * 100))}%` }} />
    </div>
  )
}

/** Display and toggle a task without altering its deadline or linked goal. */
export function TaskRow({
  task,
  today,
  onToggle,
  onEdit,
}: {
  task: Task
  today: string
  onToggle: (id: string) => void
  onEdit: (id: string) => void
}) {
  const overdue = !task.done && task.dueDate && task.dueDate < today
  return (
    <div className={`task-row ${task.done ? 'is-done' : ''}`}>
      <label className="check-target">
        <input
          type="checkbox"
          checked={task.done}
          onChange={() => onToggle(task.id)}
          aria-label={`ทำ ${task.title} เสร็จ`}
        />
        <span className="check-visual" aria-hidden="true">
          {task.done && <Check size={12} />}
        </span>
      </label>
      <button className="task-main" onClick={() => onEdit(task.id)}>
        <span className="task-title">{task.title}</span>
        <span className="task-meta">
          <span>{task.area}</span>
          {task.dueDate && (
            <span className={overdue || task.dueDate === today ? 'due-text' : ''}>
              {overdue ? 'เลยกำหนด ' : task.dueDate === today ? 'กำหนดส่งวันนี้' : 'ส่ง '}
              {task.dueDate !== today && formatDate(task.dueDate)}
            </span>
          )}
          {task.startTime && <span>{task.startTime}</span>}
          {task.goalId && <span className="goal-tag">เป้าหมาย</span>}
        </span>
      </button>
      <span className="task-duration">{humanDuration(task.duration)}</span>
    </div>
  )
}

/** Display supplied calendar entries in chronological UI rows. */
export function Agenda({
  entries,
  conflicts,
  onOpen,
  onAdd,
  date,
}: {
  entries: AgendaEntry[]
  conflicts: Set<string>
  onOpen: (entry: AgendaEntry) => void
  onAdd?: () => void
  date: string
}) {
  const list = entries.filter((entry) => entry.date === date)
  return (
    <div className="agenda">
      {list.length ? (
        list.map((entry, index) => (
          <div key={`${entry.source}-${entry.id}`}>
            {index > 0 && entry.start > list[index - 1].end && (
              <div className="free-time">
                <span>
                  ว่าง {timeLabel(list[index - 1].end)}–{timeLabel(entry.start)}
                </span>
              </div>
            )}
            <div className="agenda-row">
              <time>{timeLabel(entry.start)}</time>
              <button
                className={`agenda-block ${entry.source === 'task' ? (entry.goalId ? 'tone-goal' : 'tone-task') : 'tone-event'} ${entry.done ? 'is-done' : ''}`}
                onClick={() => onOpen(entry)}
              >
                <span className="agenda-title">{entry.title}</span>
                <span className="agenda-meta">
                  {timeLabel(entry.start)}–{timeLabel(entry.end)} <span>·</span>{' '}
                  {entry.source === 'event'
                    ? 'นัดหมาย'
                    : entry.goalId
                      ? 'เวลาให้เป้าหมาย'
                      : 'เวลาทำงาน'}
                  {entry.done && ' · เสร็จแล้ว'}
                </span>
                {conflicts.has(entry.id) && <span className="conflict-label">มีเวลาซ้อนกัน</span>}
              </button>
            </div>
          </div>
        ))
      ) : (
        <EmptyState
          title="ยังมีพื้นที่ว่างในวันนี้"
          description="เพิ่มนัดหมาย หรือกันเวลาให้สิ่งที่อยากทำ"
          action={onAdd ? 'เพิ่มกำหนดการ' : undefined}
          onAction={onAdd}
        />
      )}
    </div>
  )
}

/** Own a native dialog lifecycle, focus restoration and explicit dismissal. */
export function Modal({
  title,
  children,
  onClose,
  wide = false,
  drawer = false,
  instant = false,
}: {
  title: string
  children: ReactNode
  onClose: () => void
  wide?: boolean
  drawer?: boolean
  instant?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null),
    headingId = useId()
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = previous
    }
  }, [])
  return (
    <dialog
      ref={ref}
      data-instant={instant}
      className={`dialog ${wide ? 'dialog-wide' : ''} ${drawer ? 'dialog-drawer' : ''}`}
      aria-labelledby={headingId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === ref.current) {
          const rect = ref.current.getBoundingClientRect()
          if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          )
            onClose()
        }
      }}
    >
      <div className="dialog-heading">
        <h2 id={headingId}>{title}</h2>
        <button className="icon-button" onClick={onClose} aria-label="ปิดหน้าต่าง">
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  )
}

/** Expose a compact group of related selectable options. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div className="segmented" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={value === option.value ? 'active' : ''}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
