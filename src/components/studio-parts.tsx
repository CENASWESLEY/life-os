import { useEffect, useState } from 'react'
import { BackgroundPicture } from './appearance'
import { HeroSlideshow, OverviewMonthCalendar } from './overview-widgets'
import { appearanceFallback } from '../lib/appearance'
import { foodTotals, totalReps, workoutTitle } from '../lib/health-insights'
import { GildedBorder } from './gilded-border'
import { zodiacArtwork, zodiacForDate } from '../lib/zodiac'
import {
  ArrowUpRight,
  CircleCheck,
  Dumbbell,
  Flag,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Utensils,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Goal, LifeData, Page } from '../lib/model'
import type { EditorTarget } from './editors'
import { agendaEntries } from '../lib/model'
import { addDays, dateKey, formatDate, weekStart } from '../lib/dates'
import { Button } from './ui'

function TinyBars({ values }: { values: number[] }) {
  const max = Math.max(1, ...values)
  return (
    <span className="insight-bars" aria-hidden="true">
      {values.map((value, i) => (
        <i key={i} style={{ height: `${(value / max) * 100}%` }} />
      ))}
    </span>
  )
}
function InsightTile({
  icon: Icon,
  title,
  value,
  unit,
  detail,
  tone,
  onClick,
  children,
  photoSlot,
  preferences,
  note,
}: {
  icon: LucideIcon
  title: string
  value: string | number
  unit?: string
  detail: string
  tone: string
  onClick: () => void
  children?: ReactNode
  photoSlot: string
  preferences: LifeData['preferences']
  note: string
}) {
  return (
    <button
      type="button"
      className={`insight-tile insight-${tone}`}
      onClick={onClick}
      data-image-slot={photoSlot}
    >
      <BackgroundPicture
        preferences={preferences}
        slot={photoSlot}
        fallback={appearanceFallback(photoSlot)}
        className="insight-background"
      />
      <span className="insight-tile-tools">
        <span>
          <Icon size={18} />
        </span>
        <ArrowUpRight size={15} />
      </span>
      <span className="insight-tile-title">{title}</span>
      <small>{detail}</small>
      <span className="insight-context">{note}</span>
      <span className="insight-tile-reading">
        <strong>
          {value}
          <em>{unit}</em>
        </strong>
        {children}
      </span>
    </button>
  )
}

/** Compose the main image, data-driven summaries, monthly calendar and unique journal entrance. */
export function OverviewStudio({
  data,
  today,
  onNavigate,
  onEdit,
  onDemo,
  onJournal,
  children,
}: {
  data: LifeData
  today: string
  onNavigate: (page: Page) => void
  onEdit: (target: EditorTarget) => void
  onDemo: () => void
  onJournal: (date: string) => void
  children: ReactNode
}) {
  const [mobilePanel, setMobilePanel] = useState('summary')
  const tasks = data.tasks.filter((item) => !item.done),
    goals = data.goals.filter((goal) => goal.current < goal.target)
  const meals = data.meals.filter((item) => item.date === today)
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6))
  const workouts = data.workouts.filter(
    (item) => item.date >= weekStart(today) && item.date < addDays(weekStart(today), 7),
  )
  const percent = data.goals.length
    ? Math.round(
        (data.goals.reduce((sum, goal) => sum + Math.min(1, goal.current / goal.target), 0) /
          data.goals.length) *
          100,
      )
    : 0
  const empty =
    !data.tasks.length &&
    !data.events.length &&
    !data.goals.length &&
    !data.notes.length &&
    !data.meals.length &&
    !data.workouts.length &&
    !data.journal.length &&
    !data.annualReviews.length
  const completedOn = (day: string) =>
    data.tasks.filter(
      (item) => item.done && item.completedAt && dateKey(new Date(item.completedAt)) === day,
    ).length
  const completed = completedOn(today)
  const overdue = tasks.filter((task) => task.dueDate && task.dueDate < today)
  const priority = [...tasks].sort(
    (a, b) =>
      Number(b.quadrant === 'do') - Number(a.quadrant === 'do') ||
      (a.dueDate || '9999').localeCompare(b.dueDate || '9999'),
  )[0]
  const focusGoal = [...goals].sort((a, b) =>
    (a.deadline || '9999').localeCompare(b.deadline || '9999'),
  )[0]
  const food = foodTotals(meals)
  const latestMeal = [...meals].sort(
    (a, b) => b.time.localeCompare(a.time) || b.createdAt.localeCompare(a.createdAt),
  )[0]
  const latestWorkout = [...workouts].sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      b.time.localeCompare(a.time) ||
      b.createdAt.localeCompare(a.createdAt),
  )[0]
  const journal = data.journal.find((entry) => entry.date === today)
  const volume = zodiacForDate(today)
  return (
    <div className="overview-studio">
      <div className="studio-top" data-mobile-panel={mobilePanel}>
        <div className="overview-mobile-switch" role="group" aria-label="ส่วนของภาพรวมบนมือถือ">
          {[
            ['summary', 'สรุป 4 หมวด'],
            ['calendar', 'ปฏิทินเดือนนี้'],
            ['photos', 'ภาพของฉัน'],
          ].map(([value, label]) => (
            <button
              type="button"
              key={value}
              aria-pressed={mobilePanel === value}
              onClick={() => setMobilePanel(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <section className="personal-scene" data-image-slot="overview-identity">
          <div className="personal-scene-copy">
            <span className="personal-day">
              {formatDate(today, { weekday: 'long', day: 'numeric', month: 'short' })}
            </span>
            <h2>
              {data.preferences.profileName}
              <span>พื้นที่สำหรับชีวิตของคุณ</span>
            </h2>
          </div>
          <HeroSlideshow preferences={data.preferences} />
          <div className="personal-scene-bottom">
            <span>{completed} งานเสร็จแล้ววันนี้</span>
            <Button onClick={() => onEdit({ kind: 'task' })}>
              <Plus size={15} />
              {empty ? 'จดเรื่องแรก' : 'จดสิ่งที่นึกได้'}
            </Button>
            {empty && (
              <button className="text-button" onClick={onDemo}>
                ลองข้อมูลตัวอย่าง
              </button>
            )}
          </div>
        </section>
        <div className="insight-cluster">
          <InsightTile
            photoSlot="overview-tasks"
            preferences={data.preferences}
            note={priority ? `เริ่มจาก · ${priority.title}` : 'ไม่มีงานค้าง · จดสิ่งที่อยากทำต่อได้'}
            icon={CircleCheck}
            title="งานที่รอคุณ"
            value={tasks.length}
            unit="งาน"
            detail={`${overdue.length} เลยกำหนด · ${tasks.filter((task) => task.quadrant === 'do').length} สำคัญเร่งด่วน`}
            tone="peach"
            onClick={() => onNavigate('tasks')}
          >
            <TinyBars values={week.map(completedOn)} />
          </InsightTile>
          <InsightTile
            photoSlot="overview-goals"
            preferences={data.preferences}
            note={
              focusGoal
                ? `${focusGoal.title}${focusGoal.deadline ? ` · ${focusGoal.deadline < today ? 'เลยกำหนด ' : 'ถึง '}${formatDate(focusGoal.deadline)}` : ''}`
                : data.goals.length
                  ? 'ไปถึงทุกเป้าหมายแล้ว'
                  : 'เริ่มจากเป้าหมายเล็ก ๆ ที่อยากทำให้ได้'
            }
            icon={Flag}
            title="ภาพรวมเป้าหมาย"
            value={percent}
            unit="%"
            detail={`${goals.length} กำลังทำ · ${data.goals.length - goals.length} สำเร็จแล้ว`}
            tone="mint"
            onClick={() => onNavigate('goals')}
          >
            <span className="insight-goal-dots" aria-hidden="true">
              {Array.from({ length: 10 }, (_, i) => (
                <i key={i} className={i < Math.round(percent / 10) ? 'filled' : ''} />
              ))}
            </span>
          </InsightTile>
          <InsightTile
            photoSlot="overview-food"
            preferences={data.preferences}
            note={
              latestMeal
                ? `ล่าสุด · ${latestMeal.title}${latestMeal.time ? ` ${latestMeal.time}` : ''}`
                : 'เก็บมื้อแรกของวันนี้ไว้'
            }
            icon={Utensils}
            title="มื้ออาหารวันนี้"
            value={meals.length}
            unit="รายการ"
            detail={
              food.calories === null
                ? `${new Set(meals.map((meal) => meal.mealType)).size} มื้อ · ยังไม่ระบุ kcal`
                : `${food.calories.toLocaleString()} kcal ที่ระบุ${food.unknown ? ` · ยังไม่ระบุ ${food.unknown} รายการ` : ''}`
            }
            tone="rose"
            onClick={() => onNavigate('food')}
          >
            <TinyBars
              values={week.map((day) => data.meals.filter((item) => item.date === day).length)}
            />
          </InsightTile>
          <InsightTile
            photoSlot="overview-exercise"
            preferences={data.preferences}
            note={
              latestWorkout
                ? `ล่าสุด · ${workoutTitle(latestWorkout)}${latestWorkout.loadKg != null ? ` ${latestWorkout.loadKg} กก.` : ''}`
                : 'สัปดาห์นี้ยังไม่มีบันทึกการฝึก'
            }
            icon={Dumbbell}
            title="ได้ขยับสัปดาห์นี้"
            value={new Set(workouts.map((item) => item.date)).size}
            unit="วัน"
            detail={`${workouts.reduce((sum, item) => sum + item.sets.length, 0)} เซ็ต · ${workouts.reduce((sum, item) => sum + totalReps(item), 0)} ครั้งในสัปดาห์นี้`}
            tone="lilac"
            onClick={() => onNavigate('exercise')}
          >
            <TinyBars
              values={Array.from({ length: 7 }, (_, index) => addDays(weekStart(today), index)).map(
                (day) => data.workouts.filter((item) => item.date === day).length,
              )}
            />
          </InsightTile>
          <OverviewMonthCalendar
            data={data}
            today={today}
            onEdit={onEdit}
            onNavigate={onNavigate}
          />
        </div>
      </div>
      <div className="studio-bottom">
        <section className="studio-journal">
          <div className="studio-section-title">
            <h2>สมุดบันทึกชีวิต</h2>
            <button onClick={() => onJournal(today)} aria-label="เปิดสมุดบันทึก">
              <ArrowUpRight size={17} />
            </button>
          </div>
          <button
            type="button"
            className="overview-journal-card"
            data-sign={volume.id}
            onClick={() => onJournal(today)}
            aria-label="เปิดสมุดบันทึกวันนี้"
          >
            <BackgroundPicture
              preferences={data.preferences}
              slot="overview-journal"
              fallback={zodiacArtwork(volume.id)}
              className="overview-journal-art"
            />
            <span className="overview-journal-copy">
              <span>
                {formatDate(today, { month: 'long', year: 'numeric' })} · ราศี{volume.name}
              </span>
              <strong>
                {journal?.title || (journal ? 'เรื่องราวของวันนี้' : 'วันนี้มีเรื่องอะไรอยากเก็บไว้')}
              </strong>
              <span className="overview-journal-excerpt">
                {journal?.highlight || journal?.body || 'เขียนสักนิด แล้วเก็บวันนี้ไว้เป็นอีกหน้าของชีวิต'}
              </span>
            </span>
            <span className="overview-journal-action">
              {journal ? 'เปิดบันทึกวันนี้' : 'เขียนบันทึกวันนี้'}
              <ArrowUpRight size={15} />
            </span>
            <GildedBorder />
          </button>
        </section>
        <section className="studio-goal-path">
          <div className="studio-section-title">
            <h2>เดินหน้าไปทีละนิด</h2>
            <button onClick={() => onNavigate('goals')} aria-label="เปิดเป้าหมายทั้งหมด">
              <ArrowUpRight size={17} />
            </button>
          </div>
          <div className="studio-goal-cards">
            {goals.slice(0, 2).map((goal, index) => (
              <button key={goal.id} onClick={() => onEdit({ kind: 'goal', id: goal.id })}>
                <BackgroundPicture
                  preferences={data.preferences}
                  slot={`overview-goal-${index + 1}`}
                  fallback={`${import.meta.env.BASE_URL}images/studio/brocade-${index ? 'sapphire' : 'emerald'}.webp`}
                  className="studio-goal-art"
                />
                <Flag size={17} />
                <strong>{goal.title}</strong>
                <span>
                  {goal.current}/{goal.target} {goal.unit}
                </span>
                <i>
                  <b style={{ width: `${Math.min(100, (goal.current / goal.target) * 100)}%` }} />
                </i>
              </button>
            ))}
            {!goals.length && (
              <button onClick={() => onEdit({ kind: 'goal' })}>
                <Plus size={20} />
                <strong>ให้เป้าหมายมีที่อยู่</strong>
                <span>เริ่มสิ่งที่อยากไปให้ถึง</span>
              </button>
            )}
          </div>
        </section>
        <section className="studio-focus studio-focus-right">
          <div className="studio-section-title">
            <h2>โฟกัสของวันนี้</h2>
            <button onClick={() => onNavigate('tasks')} aria-label="เปิดหน้างาน">
              <ArrowUpRight size={17} />
            </button>
          </div>
          {children}
        </section>
      </div>
    </div>
  )
}

type TimerState = { duration: number; remaining: number; endsAt: number | null }
const timerKey = 'life-os:focus-session:v1'
function readTimer(): TimerState {
  try {
    const value = JSON.parse(localStorage.getItem(timerKey) || 'null')
    if (
      value &&
      [15, 25, 45].includes(value.duration) &&
      Number.isFinite(value.remaining) &&
      value.remaining >= 0 &&
      value.remaining <= value.duration * 60 &&
      (value.endsAt === null || Number.isFinite(value.endsAt))
    ) {
      return value.endsAt !== null && value.endsAt <= Date.now()
        ? { ...value, remaining: 0, endsAt: null }
        : value
    }
  } catch {
    /* A damaged timer should not prevent opening the workspace. */
  }
  return { duration: 25, remaining: 1500, endsAt: null }
}
/** Manage the local focus timer independently of task completion and calendar records. */
export function FocusSession() {
  const [timer, setTimer] = useState(readTimer),
    [now, setNow] = useState(Date.now)
  useEffect(() => {
    try {
      localStorage.setItem(timerKey, JSON.stringify(timer))
    } catch {
      /* The timer still works for this visit. */
    }
  }, [timer])
  useEffect(() => {
    if (!timer.endsAt) return
    const tick = () => {
      const time = Date.now()
      setNow(time)
      if (time >= timer.endsAt!)
        setTimer((previous) => ({ ...previous, endsAt: null, remaining: 0 }))
    }
    tick()
    const interval = setInterval(tick, 1000)
    return () => clearInterval(interval)
  }, [timer.endsAt])
  const remaining = timer.endsAt
    ? Math.max(0, Math.ceil((timer.endsAt - now) / 1000))
    : timer.remaining
  const running = timer.endsAt !== null && remaining > 0
  const label = `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`
  return (
    <section className="focus-session">
      <div className="focus-session-heading">
        <span>
          <CircleCheck size={18} />
          ช่วงเวลาของคุณ
        </span>
        <span>{timer.duration} นาที</span>
      </div>
      <div className="focus-dial">
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r="84" />
          <circle
            cx="100"
            cy="100"
            r="84"
            className="focus-dial-value"
            strokeDasharray={528}
            strokeDashoffset={528 * (1 - remaining / (timer.duration * 60))}
          />
        </svg>
        <div>
          <span role="timer" aria-live="off">
            {label}
          </span>
          <small role="status">
            {running ? 'กำลังโฟกัส' : remaining === 0 ? 'ครบช่วงโฟกัสแล้ว' : 'ให้เวลากับสิ่งสำคัญ'}
          </small>
        </div>
      </div>
      <div className="focus-presets" role="group" aria-label="ระยะเวลาโฟกัส">
        {[15, 25, 45].map((duration) => (
          <button
            key={duration}
            type="button"
            disabled={running}
            aria-pressed={timer.duration === duration}
            onClick={() => setTimer({ duration, remaining: duration * 60, endsAt: null })}
          >
            {duration} นาที
          </button>
        ))}
      </div>
      <div className="focus-actions">
        <Button
          variant="primary"
          onClick={() => {
            setNow(Date.now())
            setTimer(
              running
                ? { ...timer, endsAt: null, remaining }
                : { ...timer, endsAt: Date.now() + (remaining || timer.duration * 60) * 1000 },
            )
          }}
        >
          {running ? <Pause size={17} /> : <Play size={17} />} {running ? 'พักการโฟกัส' : 'เริ่มโฟกัส'}
        </Button>
        <button
          type="button"
          aria-label="เริ่มเวลาใหม่"
          onClick={() => setTimer({ ...timer, remaining: timer.duration * 60, endsAt: null })}
        >
          <RotateCcw size={17} />
        </button>
      </div>
      <p>จับเวลาต่อได้แม้เปลี่ยนหน้าใน Life OS</p>
    </section>
  )
}

/** Show one goal and its explicit result progress with an edit action. */
export function GoalSpotlight({
  goal,
  onEdit,
}: {
  goal?: Goal
  onEdit: (target: EditorTarget) => void
}) {
  const percent = goal ? Math.min(100, Math.round((goal.current / goal.target) * 100)) : 0
  return (
    <section className="goal-spotlight">
      <span className="goal-spotlight-icon">
        <Flag size={23} />
      </span>
      <h2>{goal?.title || 'สิ่งดี ๆ เริ่มจากเป้าหมายหนึ่งอย่าง'}</h2>
      <div className="goal-orbit">
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r="82" />
          <circle
            cx="100"
            cy="100"
            r="82"
            className="goal-orbit-value"
            strokeDasharray={515.2}
            strokeDashoffset={515.2 * (1 - percent / 100)}
          />
        </svg>
        <div>
          <strong>
            {percent}
            <small>%</small>
          </strong>
          <span>ความคืบหน้า</span>
        </div>
      </div>
      <p>{goal ? `${goal.current} / ${goal.target} ${goal.unit}` : 'ให้เวลากับสิ่งที่สำคัญกับคุณ'}</p>
      {goal?.deadline && (
        <small>
          ตั้งใจไว้ {formatDate(goal.deadline, { day: 'numeric', month: 'long', year: 'numeric' })}
        </small>
      )}
      <Button onClick={() => onEdit({ kind: 'goal', id: goal?.id })}>
        {goal ? 'ดูรายละเอียดเป้าหมาย' : 'เริ่มเป้าหมายของคุณ'}
        <ArrowUpRight size={15} />
      </Button>
    </section>
  )
}

/** Show weekly calendar time explicitly associated with goal work. */
export function GoalPlanning({
  data,
  today,
  onEdit,
}: {
  data: LifeData
  today: string
  onEdit: (target: EditorTarget) => void
}) {
  const entries = agendaEntries(data).filter(
    (item) => item.date >= weekStart(today) && item.date < addDays(weekStart(today), 7),
  )
  const goals = data.goals.filter((goal) => goal.current < goal.target).slice(0, 2)
  return (
    <section className="goal-planning">
      <div>
        <h2>ให้เวลากับสิ่งที่อยากเป็น</h2>
        <p>เวลาที่กันไว้ในปฏิทินสัปดาห์นี้</p>
      </div>
      <div className="goal-planning-rows">
        {goals.map((goal) => {
          const allocated = entries
            .filter((item) => item.goalId === goal.id)
            .reduce((sum, item) => sum + item.end - item.start, 0)
          return (
            <button
              type="button"
              key={goal.id}
              onClick={() => onEdit({ kind: 'task', goalId: goal.id, date: today })}
            >
              <span>
                <strong>{goal.title}</strong>
                <small>
                  {allocated}{' '}
                  {goal.weeklyMinutes
                    ? `/ ${goal.weeklyMinutes} นาทีที่ตั้งใจไว้`
                    : 'นาที · ยังไม่ตั้งเวลาอ้างอิง'}
                </small>
              </span>
              <i>
                <b
                  style={{
                    width: `${goal.weeklyMinutes ? Math.min(100, (allocated / goal.weeklyMinutes) * 100) : 0}%`,
                  }}
                />
              </i>
              <ArrowUpRight size={15} />
            </button>
          )
        })}
        {!goals.length && (
          <Button onClick={() => onEdit({ kind: 'goal' })}>
            <Plus size={16} />
            ตั้งเป้าหมายแล้วเริ่มกันเวลา
          </Button>
        )}
      </div>
    </section>
  )
}
