import { CalendarDays, CircleCheck, Dumbbell, Flag, Plus, Utensils } from 'lucide-react'
import type { LifeData, Page } from '../lib/model'
import type { EditorTarget } from './editors'
import type { HealthTarget } from './health'
import { agendaEntries, conflictingEntries } from '../lib/model'
import { addDays, formatDate, humanDuration, weekStart } from '../lib/dates'
import { estimateCalories } from '../lib/fitness'
import { Agenda, Button, EmptyState, PageHeading, Progress, SectionHeading } from './ui'
import { StoredPhoto } from './photo'
import { ProfilePhoto } from './profile'

/** Render the reusable legacy overview composition; the current route uses OverviewStudio. */
export function OverviewPage({
  data,
  today,
  onNavigate,
  onEdit,
  onHealth,
  onDemo,
}: {
  data: LifeData
  today: string
  onNavigate: (page: Page) => void
  onEdit: (target: EditorTarget) => void
  onHealth: (target: HealthTarget) => void
  onDemo: () => void
}) {
  const entries = agendaEntries(data),
    start = weekStart(today),
    end = addDays(start, 7)
  const workouts = data.workouts.filter((item) => item.date >= start && item.date < end)
  const workoutMinutes = workouts.reduce((sum, item) => sum + item.duration, 0)
  const meals = data.meals.filter((item) => item.date === today),
    mealCalories = meals.reduce((sum, item) => sum + (item.calories || 0), 0)
  const activeTasks = data.tasks.filter((task) => !task.done),
    goals = data.goals.filter((goal) => goal.current < goal.target)
  const upcoming = entries
    .filter((entry) => entry.date >= today && entry.date <= addDays(today, 7))
    .slice(0, 6)
  const empty =
    !data.tasks.length &&
    !data.events.length &&
    !data.notes.length &&
    !data.goals.length &&
    !data.workouts.length &&
    !data.meals.length &&
    !data.journal.length &&
    !data.annualReviews.length
  return (
    <>
      <PageHeading
        title="ภาพรวมชีวิต"
        subtitle={`ทุกเรื่องสำคัญในพื้นที่เดียว · ${formatDate(today, { day: 'numeric', month: 'long', year: 'numeric' })}`}
      />
      <div className="personal-intro">
        <ProfilePhoto preferences={data.preferences} className="profile-portrait" />
        <div>
          <h2>{data.preferences.profileName}</h2>
          <p>จัดวันของคุณ ให้มีพื้นที่สำหรับชีวิตที่ต้องการ</p>
          <div className="button-row">
            <Button variant="primary" onClick={() => onEdit({ kind: 'task' })}>
              <Plus size={16} />
              {empty ? 'จดเรื่องแรก' : 'จดสิ่งที่นึกได้'}
            </Button>
            {empty && (
              <Button variant="quiet" onClick={onDemo}>
                ลองข้อมูลตัวอย่าง
              </Button>
            )}
          </div>
        </div>
        <div className="intro-orbit" aria-hidden="true">
          <span />
          <i />
        </div>
      </div>
      <div className="overview-metrics">
        <button onClick={() => onNavigate('tasks')}>
          <CircleCheck size={20} />
          <span>
            งานที่ยังไม่เสร็จ
            <strong>
              {activeTasks.length}
              <small> งาน</small>
            </strong>
          </span>
        </button>
        <button onClick={() => onNavigate('goals')}>
          <Flag size={20} />
          <span>
            เป้าหมายที่กำลังทำ
            <strong>
              {goals.length}
              <small> เป้าหมาย</small>
            </strong>
          </span>
        </button>
        <button onClick={() => onNavigate('exercise')}>
          <Dumbbell size={20} />
          <span>
            ขยับร่างกายสัปดาห์นี้
            <strong>
              {workoutMinutes}
              <small> นาที</small>
            </strong>
          </span>
        </button>
        <button onClick={() => onNavigate('food')}>
          <Utensils size={20} />
          <span>
            อาหารที่บันทึกวันนี้
            <strong>
              {meals.length}
              <small> รายการ</small>
            </strong>
          </span>
        </button>
      </div>
      <div className="overview-grid">
        <section>
          <SectionHeading
            title="กำหนดการวันนี้"
            action="ดูปฏิทิน"
            onAction={() => onNavigate('calendar')}
          />
          <Agenda
            entries={entries}
            conflicts={conflictingEntries(entries)}
            date={today}
            onOpen={(entry) => onEdit({ kind: entry.source, id: entry.id })}
            onAdd={() => onEdit({ kind: 'event', date: today })}
          />
        </section>
        <section>
          <SectionHeading
            title="สิ่งที่กำลังเดินหน้า"
            action="เป้าหมายทั้งหมด"
            onAction={() => onNavigate('goals')}
          />
          {goals.slice(0, 3).map((goal) => (
            <button
              className="overview-goal"
              key={goal.id}
              onClick={() => onEdit({ kind: 'goal', id: goal.id })}
            >
              <strong>{goal.title}</strong>
              <span>
                {goal.current} / {goal.target} {goal.unit}
              </span>
              <Progress value={goal.current} max={goal.target} label={goal.title} />
            </button>
          ))}
          {!goals.length && (
            <EmptyState
              title="เลือกสิ่งที่อยากไปให้ถึง"
              action="ตั้งเป้าหมาย"
              onAction={() => onEdit({ kind: 'goal' })}
            />
          )}
          <div className="overview-health">
            <h3>ดูแลตัวเอง</h3>
            <button onClick={() => onNavigate('exercise')}>
              <Dumbbell size={18} />
              <span>
                สัปดาห์นี้ {humanDuration(workoutMinutes)}
                <small>
                  พลังงานรวมประมาณ{' '}
                  {workouts.reduce(
                    (sum, item) =>
                      sum + estimateCalories(item.met || 0, item.weight || 0, item.duration),
                    0,
                  )}{' '}
                  kcal
                </small>
              </span>
            </button>
            <button onClick={() => onNavigate('food')}>
              <Utensils size={18} />
              <span>
                วันนี้ {mealCalories} kcal ที่กรอกไว้
                <small>
                  {meals.filter((meal) => meal.calories === null).length} รายการยังไม่ระบุแคลอรี
                </small>
              </span>
            </button>
          </div>
        </section>
        <section>
          <SectionHeading
            title="รออยู่ใน 7 วันข้างหน้า"
            action="เปิดกำหนดการ"
            onAction={() => onNavigate('calendar')}
          />
          {upcoming.map((entry) => (
            <button
              className="overview-upcoming"
              key={`${entry.source}-${entry.id}`}
              onClick={() => onEdit({ kind: entry.source, id: entry.id })}
            >
              <CalendarDays size={18} />
              <span>
                <strong>{entry.title}</strong>
                <small>
                  {formatDate(entry.date)} · {String(Math.floor(entry.start / 60)).padStart(2, '0')}
                  :{String(entry.start % 60).padStart(2, '0')}
                </small>
              </span>
            </button>
          ))}
          {!upcoming.length && <p className="form-hint">ยังไม่มีกำหนดการในช่วงนี้</p>}
        </section>
        <section>
          <SectionHeading
            title="ความคิดและมื้อที่อยากจำ"
            action="เปิดคลัง"
            onAction={() => onNavigate('library')}
          />
          {meals.find((meal) => meal.photoId) && (
            <button
              className="overview-meal"
              onClick={() => onHealth({ kind: 'meal', id: meals.find((meal) => meal.photoId)!.id })}
            >
              <StoredPhoto id={meals.find((meal) => meal.photoId)!.photoId} alt="อาหารที่บันทึกวันนี้" />
              <span>
                {meals.find((meal) => meal.photoId)!.title}
                <small>อาหารวันนี้</small>
              </span>
            </button>
          )}
          {[...data.notes]
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
            .slice(0, 3)
            .map((note) => (
              <button
                className="overview-note"
                key={note.id}
                onClick={() => onEdit({ kind: 'note', id: note.id })}
              >
                <strong>{note.title}</strong>
                <small>{note.body.slice(0, 85) || note.area}</small>
              </button>
            ))}
          {!data.notes.length && (
            <EmptyState
              title="เก็บความคิดไว้ก่อน"
              action="เขียนบันทึก"
              onAction={() => onEdit({ kind: 'note' })}
            />
          )}
        </section>
      </div>
    </>
  )
}
