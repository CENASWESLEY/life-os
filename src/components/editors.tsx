import { TimeInput } from './time-input'
import { FormPages } from './paging'
import { cloneElement, useId, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { FormEvent, ReactElement } from 'react'
import {
  areas,
  eventSchema,
  goalSchema,
  newTask,
  noteSchema,
  quadrants,
  recurrenceLabels,
  taskSchema,
  uid,
} from '../lib/model'
import type { EntryKind, Goal, LifeData, LifeEvent, Note, Task } from '../lib/model'
import { dateKey, minutes } from '../lib/dates'
import { Button, EditorChangeNotice, Modal, Segmented } from './ui'

export type EditorTarget = {
  kind: EntryKind
  id?: string
  date?: string
  time?: string
  goalId?: string
  quadrant?: Task['quadrant']
}
type EditorProps = {
  instant?: boolean
  target: EditorTarget
  data: LifeData
  onSave: (kind: EntryKind, entry: Task | LifeEvent | Goal | Note) => void
  onDelete: (kind: EntryKind, id: string) => void
  onClose: () => void
  conflict?: boolean
  onReload: () => void
}

/** Associate an editor label with its input content. */
export function Field({
  label,
  children,
  hint,
  className = '',
}: {
  label: string
  children: ReactElement<{ id?: string; 'aria-describedby'?: string }>
  hint?: string
  className?: string
}) {
  const id = useId()
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>{label}</label>
      {cloneElement(children, { id, 'aria-describedby': hint ? `${id}-hint` : undefined })}
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  )
}

function AreaSelect({
  value,
  onChange,
  ...props
}: {
  value: Task['area']
  onChange: (value: Task['area']) => void
  id?: string
  'aria-describedby'?: string
}) {
  return (
    <select
      {...props}
      value={value}
      onChange={(event) => onChange(event.target.value as Task['area'])}
    >
      {areas.map((area) => (
        <option key={area}>{area}</option>
      ))}
    </select>
  )
}

/** Render editor save/cancel actions and the explicit delete flow. */
export function Footer({
  isNew,
  onClose,
  onDelete,
}: {
  isNew: boolean
  onClose: () => void
  onDelete?: () => void
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  return (
    <div className="editor-footer">
      {onDelete && (
        <div className="delete-action">
          {confirmDelete ? (
            <>
              <span>ยืนยันการลบ?</span>
              <button type="button" className="text-button danger-text" onClick={onDelete}>
                ลบรายการนี้
              </button>
              <button type="button" className="text-button" onClick={() => setConfirmDelete(false)}>
                เก็บไว้
              </button>
            </>
          ) : (
            <button
              type="button"
              className="icon-button danger-text"
              onClick={() => setConfirmDelete(true)}
              aria-label="ลบรายการ"
            >
              <Trash2 size={18} />
            </button>
          )}
        </div>
      )}
      <div className="editor-save">
        <Button onClick={onClose}>ยกเลิก</Button>
        <Button type="submit" variant="primary">
          {isNew ? 'เก็บไว้' : 'บันทึก'}
        </Button>
      </div>
    </div>
  )
}

/** Select the correct task, event, goal or note form for an editor target. */
export function EntryEditor(props: EditorProps) {
  const [kind, setKind] = useState<EntryKind>(props.target.kind)
  const labels = { task: 'งาน', event: 'นัดหมาย', goal: 'เป้าหมาย', note: 'บันทึก' }
  return (
    <Modal
      title={props.target.id ? `แก้ไข${labels[kind]}` : 'จดสิ่งที่นึกได้'}
      onClose={props.onClose}
      drawer={!!props.target.id}
      instant={props.instant}
    >
      {props.conflict && <EditorChangeNotice onReload={props.onReload} />}
      {!props.target.id && (
        <Segmented
          label="ประเภทข้อมูล"
          value={kind}
          onChange={setKind}
          options={[
            { value: 'task', label: 'งาน' },
            { value: 'event', label: 'นัดหมาย' },
            { value: 'note', label: 'บันทึก' },
            { value: 'goal', label: 'เป้าหมาย' },
          ]}
        />
      )}
      <div className="editor-content" key={kind}>
        {kind === 'task' ? (
          <TaskEditor {...props} />
        ) : kind === 'event' ? (
          <EventEditor {...props} />
        ) : kind === 'goal' ? (
          <GoalEditor {...props} />
        ) : (
          <NoteEditor {...props} />
        )}
      </div>
    </Modal>
  )
}

function TaskEditor({ target, data, onSave, onDelete, onClose }: EditorProps) {
  const existing = data.tasks.find((task) => task.id === target.id)
  const [task, setTask] = useState<Task>(
    () =>
      existing || {
        ...newTask(),
        plannedDate: target.date || '',
        startTime: target.time || '',
        goalId: target.goalId || '',
        quadrant: target.quadrant || (target.goalId ? 'schedule' : 'inbox'),
      },
  )
  const [error, setError] = useState('')
  const set = <K extends keyof Task>(key: K, value: Task[K]) =>
    setTask((previous) => ({ ...previous, [key]: value }))
  function submit(event: FormEvent) {
    event.preventDefault()
    if (task.startTime && !task.plannedDate) {
      setError('เลือกวันที่ตั้งใจทำด้วย เพื่อเพิ่มช่วงเวลาบนปฏิทิน')
      return
    }
    if (task.startTime && minutes(task.startTime) + task.duration > 1440) {
      setError('ช่วงเวลานี้ข้ามวัน กรุณาแบ่งงานหรือเลือกเวลาใหม่')
      return
    }
    const parsed = taskSchema.safeParse(task)
    if (!parsed.success) {
      setError('ตรวจสอบชื่องาน วันที่ และระยะเวลาอีกครั้ง')
      return
    }
    onSave('task', parsed.data)
  }
  return (
    <FormPages onSubmit={submit}>
      <Field label="สิ่งที่ต้องทำ">
        <input
          autoFocus
          required
          maxLength={200}
          value={task.title}
          onChange={(event) => set('title', event.target.value)}
          placeholder="มีอะไรอยู่ในหัวตอนนี้…"
        />
      </Field>
      <Field label="รายละเอียด">
        <textarea
          rows={3}
          value={task.description}
          onChange={(event) => set('description', event.target.value)}
          placeholder="จดเพิ่มได้ หรือเว้นไว้ก่อน"
          maxLength={50000}
        />
      </Field>
      <div className="field-grid">
        <Field label="ด้านของชีวิต">
          <AreaSelect value={task.area} onChange={(value) => set('area', value)} />
        </Field>
        <Field label="ความสำคัญ">
          <select
            value={task.quadrant}
            onChange={(event) => set('quadrant', event.target.value as Task['quadrant'])}
          >
            <option value="inbox">ยังไม่จัดประเภท</option>
            {quadrants.map((quadrant) => (
              <option key={quadrant.id} value={quadrant.id}>
                {quadrant.title}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="กำหนดส่ง" hint="เส้นตายที่ต้องเสร็จ แยกจากวันที่เลือกลงมือทำ">
        <input
          type="date"
          value={task.dueDate}
          onChange={(event) => set('dueDate', event.target.value)}
        />
      </Field>
      <div className="field-grid">
        <Field label="วันที่ตั้งใจทำ">
          <input
            type="date"
            value={task.plannedDate}
            onChange={(event) => set('plannedDate', event.target.value)}
          />
        </Field>
        <Field label="เริ่มเวลา">
          <TimeInput
            value={task.startTime}
            onChange={(event) => set('startTime', event.target.value)}
          />
        </Field>
      </div>
      <div className="field-grid">
        <Field label="ใช้เวลาประมาณ (นาที)">
          <input
            type="number"
            required
            min={5}
            max={720}
            step={5}
            value={task.duration}
            onChange={(event) => set('duration', Number(event.target.value))}
          />
        </Field>
        <Field label="ทำซ้ำ">
          <select
            value={task.recurrence}
            onChange={(event) => set('recurrence', event.target.value as Task['recurrence'])}
          >
            {Object.entries(recurrenceLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="เชื่อมกับเป้าหมาย">
        <select value={task.goalId} onChange={(event) => set('goalId', event.target.value)}>
          <option value="">งานทั่วไป ไม่ต้องเชื่อมเป้าหมาย</option>
          {data.goals.map((goal) => (
            <option key={goal.id} value={goal.id}>
              {goal.title}
            </option>
          ))}
        </select>
      </Field>
      {task.recurrence !== 'none' && (
        <p className="form-hint">เมื่อทำเสร็จ ระบบจะสร้างงานรอบถัดไปจากวันที่ตั้งใจทำหรือกำหนดส่ง</p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <Footer
        isNew={!existing}
        onClose={onClose}
        onDelete={existing ? () => onDelete('task', existing.id) : undefined}
      />
    </FormPages>
  )
}

function EventEditor({ target, data, onSave, onDelete, onClose }: EditorProps) {
  const existing = data.events.find((event) => event.id === target.id)
  const [item, setItem] = useState<LifeEvent>(
    () =>
      existing || {
        id: uid(),
        title: '',
        description: '',
        date: target.date || dateKey(),
        startTime: target.time || '09:00',
        endTime: target.time
          ? `${String(Math.min(23, Math.floor(minutes(target.time) / 60) + 1)).padStart(2, '0')}:00`
          : '10:00',
        area: 'ชีวิตส่วนตัว',
        createdAt: new Date().toISOString(),
      },
  )
  const [error, setError] = useState('')
  const set = <K extends keyof LifeEvent>(key: K, value: LifeEvent[K]) =>
    setItem((previous) => ({ ...previous, [key]: value }))
  return (
    <FormPages
      onSubmit={(event) => {
        event.preventDefault()
        const parsed = eventSchema.safeParse(item)
        if (!parsed.success) {
          setError('ใส่ชื่อนัดหมายและเลือกเวลาสิ้นสุดที่อยู่หลังเวลาเริ่ม หากข้ามวันให้แบ่งเป็นสองนัดหมาย')
          return
        }
        onSave('event', parsed.data)
      }}
    >
      <Field label="ชื่อนัดหมาย">
        <input
          autoFocus
          required
          maxLength={200}
          value={item.title}
          onChange={(event) => set('title', event.target.value)}
          placeholder="มีนัดอะไรในวันของคุณ"
        />
      </Field>
      <Field label="วันที่">
        <input
          type="date"
          required
          value={item.date}
          onChange={(event) => set('date', event.target.value)}
        />
      </Field>
      <div className="field-grid">
        <Field label="เริ่ม">
          <TimeInput
            required
            value={item.startTime}
            onChange={(event) => set('startTime', event.target.value)}
          />
        </Field>
        <Field label="สิ้นสุด">
          <TimeInput
            required
            value={item.endTime}
            onChange={(event) => set('endTime', event.target.value)}
          />
        </Field>
      </div>
      <Field label="ด้านของชีวิต">
        <AreaSelect value={item.area} onChange={(value) => set('area', value)} />
      </Field>
      <Field label="สถานที่ ลิงก์ หรือรายละเอียด">
        <textarea
          rows={5}
          value={item.description}
          onChange={(event) => set('description', event.target.value)}
          maxLength={50000}
          placeholder="รายละเอียดที่อยากจำก่อนถึงเวลานัด"
        />
      </Field>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <Footer
        isNew={!existing}
        onClose={onClose}
        onDelete={existing ? () => onDelete('event', existing.id) : undefined}
      />
    </FormPages>
  )
}

function GoalEditor({ target, data, onSave, onDelete, onClose }: EditorProps) {
  const existing = data.goals.find((goal) => goal.id === target.id)
  const [goal, setGoal] = useState<Goal>(
    () =>
      existing || {
        id: uid(),
        title: '',
        description: '',
        area: 'ชีวิตส่วนตัว',
        target: 12,
        current: 0,
        unit: 'ครั้ง',
        deadline: '',
        weeklyMinutes: 60,
        createdAt: new Date().toISOString(),
      },
  )
  const [error, setError] = useState('')
  const set = <K extends keyof Goal>(key: K, value: Goal[K]) =>
    setGoal((previous) => ({ ...previous, [key]: value }))
  return (
    <FormPages
      onSubmit={(event) => {
        event.preventDefault()
        const parsed = goalSchema.safeParse(goal)
        if (!parsed.success) {
          setError('ตรวจสอบชื่อเป้าหมาย หน่วย และจำนวนที่ต้องการ')
          return
        }
        onSave('goal', parsed.data)
      }}
    >
      <Field label="สิ่งที่อยากไปให้ถึง">
        <input
          autoFocus
          required
          maxLength={200}
          value={goal.title}
          onChange={(event) => set('title', event.target.value)}
          placeholder="เช่น อ่านหนังสือ 6 เล่ม"
        />
      </Field>
      <Field label="เหตุผลและผลลัพธ์ที่ต้องการ">
        <textarea
          rows={3}
          value={goal.description}
          onChange={(event) => set('description', event.target.value)}
          maxLength={50000}
          placeholder="ทำไมเรื่องนี้จึงสำคัญกับคุณ"
        />
      </Field>
      <div className="field-grid">
        <Field label="ด้านของชีวิต">
          <AreaSelect value={goal.area} onChange={(value) => set('area', value)} />
        </Field>
        <Field label="วันเป้าหมาย">
          <input
            type="date"
            value={goal.deadline}
            onChange={(event) => set('deadline', event.target.value)}
          />
        </Field>
      </div>
      <div className="field-grid three-fields">
        <Field label="ทำได้แล้ว">
          <input
            type="number"
            required
            min={0}
            max={100000000}
            step="any"
            value={goal.current}
            onChange={(event) => set('current', Number(event.target.value))}
          />
        </Field>
        <Field label="เป้าหมาย">
          <input
            type="number"
            required
            min={0.01}
            max={100000000}
            step="any"
            value={goal.target}
            onChange={(event) => set('target', Number(event.target.value))}
          />
        </Field>
        <Field label="หน่วย">
          <input
            required
            maxLength={30}
            value={goal.unit}
            onChange={(event) => set('unit', event.target.value)}
            placeholder="เล่ม / บท / ครั้ง"
          />
        </Field>
      </div>
      <Field label="เวลาที่อยากให้ต่อสัปดาห์ (นาที)" hint="ใช้ดูเวลาที่กันไว้ในปฏิทิน แยกจากความคืบหน้าตามผลลัพธ์">
        <input
          type="number"
          min={0}
          max={10080}
          step={5}
          value={goal.weeklyMinutes}
          onChange={(event) => set('weeklyMinutes', Number(event.target.value))}
        />
      </Field>
      {existing && (
        <p className="form-hint">
          {data.tasks.filter((task) => task.goalId === goal.id).length} งานเชื่อมกับเป้าหมายนี้
          หากลบเป้าหมาย งานและบันทึกจะยังอยู่
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <Footer
        isNew={!existing}
        onClose={onClose}
        onDelete={existing ? () => onDelete('goal', existing.id) : undefined}
      />
    </FormPages>
  )
}

function NoteEditor({ target, data, onSave, onDelete, onClose }: EditorProps) {
  const existing = data.notes.find((note) => note.id === target.id)
  const [note, setNote] = useState<Note>(
    () =>
      existing || {
        id: uid(),
        title: '',
        body: '',
        kind: 'note',
        area: 'ชีวิตส่วนตัว',
        goalId: target.goalId || '',
        updatedAt: new Date().toISOString(),
      },
  )
  const [error, setError] = useState('')
  const set = <K extends keyof Note>(key: K, value: Note[K]) =>
    setNote((previous) => ({ ...previous, [key]: value }))
  return (
    <FormPages
      onSubmit={(event) => {
        event.preventDefault()
        const parsed = noteSchema.safeParse({ ...note, updatedAt: new Date().toISOString() })
        if (!parsed.success) {
          setError('ใส่ชื่อบันทึกก่อนเก็บไว้')
          return
        }
        onSave('note', parsed.data)
      }}
    >
      <Field label="ชื่อบันทึก">
        <input
          autoFocus
          required
          maxLength={200}
          value={note.title}
          onChange={(event) => set('title', event.target.value)}
          placeholder="อยากเก็บเรื่องอะไรไว้"
        />
      </Field>
      <div className="field-grid">
        <Field label="ประเภท">
          <select
            value={note.kind}
            onChange={(event) => set('kind', event.target.value as Note['kind'])}
          >
            <option value="note">โน้ต</option>
            <option value="interest">สิ่งที่สนใจ</option>
            <option value="someday">สักวันอยากทำ</option>
          </select>
        </Field>
        <Field label="ด้านของชีวิต">
          <AreaSelect value={note.area} onChange={(value) => set('area', value)} />
        </Field>
      </div>
      <Field label="เนื้อหา">
        <textarea
          className="note-textarea"
          rows={12}
          value={note.body}
          onChange={(event) => set('body', event.target.value)}
          maxLength={100000}
          placeholder="เขียนได้เต็มที่ ยังไม่ต้องจัดให้เรียบร้อย"
        />
      </Field>
      <Field label="เชื่อมกับเป้าหมาย">
        <select value={note.goalId} onChange={(event) => set('goalId', event.target.value)}>
          <option value="">ไม่เชื่อมเป้าหมาย</option>
          {data.goals.map((goal) => (
            <option key={goal.id} value={goal.id}>
              {goal.title}
            </option>
          ))}
        </select>
      </Field>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <Footer
        isNew={!existing}
        onClose={onClose}
        onDelete={existing ? () => onDelete('note', existing.id) : undefined}
      />
    </FormPages>
  )
}

/** Expose the shared add-entry action without owning record persistence. */
export function AddEntryButton({
  onClick,
  label = 'เพิ่มรายการ',
}: {
  onClick: () => void
  label?: string
}) {
  return (
    <Button variant="primary" onClick={onClick}>
      <Plus size={17} />
      {label}
    </Button>
  )
}
