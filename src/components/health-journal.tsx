import { useRef, useState } from 'react'
import {
  ArrowUpRight,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Plus,
  Utensils,
} from 'lucide-react'
import type { ReactNode } from 'react'
import type { LifeData, Meal, Workout } from '../lib/model'
import type { HealthTarget } from './health'
import { addDays, addMonths, formatDate, minutes, monthDates, parseDate } from '../lib/dates'
import { mealLabels } from '../lib/fitness'
import {
  foodTotals,
  longestRun,
  mostFrequent,
  totalReps,
  workoutTitle,
} from '../lib/health-insights'
import { Button } from './ui'
import { ViewTabs } from './paging'
import { MealPicture } from './meal-picture'
import { culinaryArt } from '../lib/culinary-art'
import { trainingGroups } from '../lib/training'
import { useCalendarDate } from '../hooks/use-calendar-date'

type View = 'day' | 'month' | 'year'
type RecordItem = Meal | Workout
type Props = {
  data: LifeData
  today: string
  kind: 'meal' | 'workout'
  onEdit: (target: HealthTarget) => void
  onDateChange: (date: string) => void
}
const isMeal = (item: RecordItem): item is Meal => 'mealType' in item
const number = (value: number) => value.toLocaleString('th-TH')
const weekdays = ['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.', 'อา.']

function JournalSection({
  title,
  detail,
  children,
  className = '',
  action,
}: {
  title: string
  detail?: string
  children: ReactNode
  className?: string
  action?: ReactNode
}) {
  return (
    <section className={`journal-section ${className}`}>
      <div className="journal-section-heading">
        <div>
          <h2>{title}</h2>
          {detail && <p>{detail}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

/** Review manual health records by day/month/year with an independent internal history scroller. */
export function HealthJournal({ data, today, kind, onEdit, onDateChange }: Props) {
  const [date, setDate] = useCalendarDate(today)
  const [view, setView] = useState<View>('day')
  const [mealFilter, setMealFilter] = useState('all')
  const scrollRef = useRef<HTMLDivElement>(null),
    historyRef = useRef<HTMLDivElement>(null)
  const food = kind === 'meal',
    all: RecordItem[] = food ? data.meals : data.workouts
  const prefix = view === 'day' ? date : view === 'month' ? date.slice(0, 7) : date.slice(0, 4)
  const records = all.filter((item) => item.date.startsWith(prefix))
  const dayMeals = data.meals.filter((item) => item.date === date)
  const dayWorkouts = data.workouts.filter((item) => item.date === date)
  const monthItems = all.filter((item) => item.date.startsWith(date.slice(0, 7)))
  const totals = foodTotals(records.filter(isMeal))
  const exercise = records.filter((item): item is Workout => !isMeal(item))
  const days = new Set(records.map((item) => item.date)).size
  const scopedLabel = view === 'day' ? 'วันนี้ที่เลือก' : view === 'month' ? 'เดือนที่เลือก' : 'ปีที่เลือก'
  const changeView = (next: View) => {
    setView(next)
    scrollRef.current?.scrollTo({ top: 0 })
    setMealFilter('all')
  }
  const chooseDate = (next: string, nextView: View = view) => {
    setDate(next)
    onDateChange(next)
    changeView(nextView)
  }
  function move(direction: number) {
    chooseDate(
      view === 'day'
        ? addDays(date, direction)
        : addMonths(date, direction * (view === 'year' ? 12 : 1)),
    )
  }
  const metrics = food
    ? [
        ['อาหารที่บันทึก', number(records.length), 'รายการ'],
        ['แคลอรีที่ระบุ', totals.calories === null ? '—' : number(totals.calories), 'kcal'],
        view === 'day'
          ? ['มื้อที่บันทึก', number(new Set(dayMeals.map((item) => item.mealType)).size), 'มื้อ']
          : ['วันที่มีบันทึก', number(days), 'วัน'],
        ['ภาพความทรงจำ', number(totals.photos), 'รูป'],
      ]
    : [
        view === 'day'
          ? ['กิจกรรมที่บันทึก', number(exercise.length), 'รายการ']
          : ['วันที่ได้ขยับ', number(days), 'วัน'],
        ['เซ็ตที่บันทึก', number(exercise.reduce((sum, item) => sum + item.sets.length, 0)), 'เซ็ต'],
        ['จำนวนครั้งรวม', number(exercise.reduce((sum, item) => sum + totalReps(item), 0)), 'ครั้ง'],
        [
          'เวลาที่ระบุ',
          exercise.some((item) => item.duration)
            ? number(exercise.reduce((sum, item) => sum + item.duration, 0))
            : '—',
          'นาที',
        ],
      ]
  const ranking = mostFrequent(monthItems, (item) =>
    isMeal(item) ? item.title : workoutTitle(item),
  ).slice(0, 5)
  const shown = records
    .filter((item) => !isMeal(item) || mealFilter === 'all' || item.mealType === mealFilter)
    .sort(
      (a, b) =>
        (view === 'day' ? 0 : b.date.localeCompare(a.date)) ||
        (a.time || '99:99').localeCompare(b.time || '99:99'),
    )
  return (
    <div className={`health-journal ${food ? 'food-journal' : 'exercise-journal'}`}>
      <div className="journal-toolbar">
        <ViewTabs
          value={view}
          onChange={changeView}
          label={food ? 'มุมมองอาหาร' : 'มุมมองออกกำลังกาย'}
          options={[
            { value: 'day', label: 'รายวัน' },
            { value: 'month', label: 'รายเดือน' },
            { value: 'year', label: 'รายปี' },
          ]}
        />
        <div className="journal-date-control">
          <button type="button" aria-label="ช่วงก่อนหน้า" onClick={() => move(-1)}>
            <ChevronLeft size={17} />
          </button>
          <label>
            <span className="sr-only">วันที่บันทึก</span>
            <input
              type="date"
              value={date}
              onChange={(event) => {
                if (event.target.value) chooseDate(event.target.value)
              }}
            />
          </label>
          <button type="button" aria-label="ช่วงถัดไป" onClick={() => move(1)}>
            <ChevronRight size={17} />
          </button>
          <button type="button" onClick={() => chooseDate(today)}>
            วันนี้
          </button>
        </div>
      </div>
      <div
        className="health-scroll"
        ref={scrollRef}
        tabIndex={0}
        role="region"
        aria-label={food ? 'บันทึกและสถิติอาหาร' : 'บันทึกและสถิติออกกำลังกาย'}
      >
        <div className="journal-period-title">
          <h2>
            {formatDate(
              date,
              view === 'day'
                ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
                : view === 'month'
                  ? { month: 'long', year: 'numeric' }
                  : { year: 'numeric' },
            )}
          </h2>
          <span>{scopedLabel}</span>
        </div>
        <div className="journal-metrics">
          {metrics.map(([label, value, unit]) => (
            <div key={label}>
              <span>{label}</span>
              <strong>
                {value}
                <small>{unit}</small>
              </strong>
            </div>
          ))}
        </div>
        {food && (
          <p className="journal-data-note">
            แคลอรีระบุแล้ว {totals.known}/{records.length} รายการ
            {totals.unknown
              ? ` · ยังไม่ระบุ ${totals.unknown} รายการ ยอดรวมจึงยังไม่ครบ`
              : ' · ใช้ตัวเลขที่คุณกรอกเอง'}
          </p>
        )}
        {food && <p className="culinary-image-note">มื้อที่ไม่ได้แนบรูป ใช้ภาพอาหารประกอบให้โดยอัตโนมัติ</p>}
        <div className="journal-columns">
          <div className="journal-primary">
            {view === 'day' ? (
              food ? (
                <JournalSection
                  className="culinary-rhythm"
                  title="จังหวะมื้ออาหาร"
                  detail="เวลา 24 ชั่วโมง · 00:00 เที่ยงคืน ถึง 23:59"
                >
                  <MealOrbit
                    meals={dayMeals}
                    onEdit={onEdit}
                    date={date}
                    onFilter={(type) => {
                      setMealFilter(type)
                      requestAnimationFrame(() => {
                        const container = scrollRef.current,
                          target = historyRef.current
                        if (container && target)
                          container.scrollTo({
                            top:
                              target.getBoundingClientRect().top -
                              container.getBoundingClientRect().top +
                              container.scrollTop,
                          })
                      })
                    }}
                  />
                </JournalSection>
              ) : (
                <TrainingDay workouts={dayWorkouts} date={date} onEdit={onEdit} />
              )
            ) : (
              <JournalSection
                title={view === 'month' ? 'ปฏิทินของเดือน' : 'ทุกเดือนในปีนี้'}
                detail={food ? 'เลือกวันเพื่อเปิดมื้ออาหารและรูปที่บันทึก' : 'เลือกวันเพื่อดูท่า เซ็ต และจำนวนครั้ง'}
              >
                <HealthCalendar
                  records={all}
                  date={date}
                  today={today}
                  food={food}
                  year={view === 'year'}
                  onDay={(next) => chooseDate(next, 'day')}
                  onMonth={(next) => chooseDate(next, 'month')}
                />
              </JournalSection>
            )}
            <div ref={historyRef} className="journal-history-anchor">
              <JournalSection
                title={food ? 'บันทึกอาหาร' : 'บันทึกการออกกำลังกาย'}
                detail={`${records.length} รายการใน${scopedLabel}`}
                action={
                  <Button onClick={() => onEdit({ kind, date })}>
                    <Plus size={15} />
                    {food ? 'เพิ่มอาหาร' : 'เพิ่มกิจกรรม'}
                  </Button>
                }
              >
                {food && (
                  <div className="journal-meal-filters" role="group" aria-label="กรองมื้ออาหาร">
                    {[['all', 'ทุกมื้อ'], ...Object.entries(mealLabels)].map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={mealFilter === value}
                        onClick={() => setMealFilter(value)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
                <History
                  key={`${kind}-${prefix}-${mealFilter}`}
                  items={shown}
                  food={food}
                  onEdit={onEdit}
                  date={date}
                  showDate={view !== 'day'}
                />
              </JournalSection>
            </div>
          </div>
          <aside className="journal-insights" aria-label="สรุปและแนวโน้ม">
            <JournalSection
              title={food ? 'เมนูที่กินบ่อย' : 'กิจกรรมที่ทำบ่อย'}
              detail={formatDate(date, { month: 'long', year: 'numeric' })}
            >
              {ranking.length ? (
                <ol className="journal-ranking">
                  {ranking.map((item, index) => (
                    <li key={item.title}>
                      <span className="ranking-order">{index + 1}</span>
                      {food && isMeal(item.item) && (
                        <MealPicture
                          meal={item.item}
                          className="culinary-ranking-photo"
                          decorative
                        />
                      )}
                      <div>
                        <strong>{item.title}</strong>
                        <div className="ranking-bar">
                          <span style={{ width: `${(item.count / ranking[0].count) * 100}%` }} />
                        </div>
                      </div>
                      <span>{item.count} ครั้ง</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="journal-empty-copy">เมื่อเริ่มบันทึกเดือนนี้ เมนูและกิจกรรมที่กลับมาซ้ำจะอยู่ตรงนี้</p>
              )}
            </JournalSection>
            <JournalSection
              title={food ? 'จำนวนอาหารที่บันทึก' : 'จำนวนครั้งที่ออกกำลังกาย'}
              detail={
                view === 'day'
                  ? 'ย้อนหลัง 7 วันจากวันที่เลือก'
                  : view === 'month'
                    ? 'รายวันในเดือนที่เลือก'
                    : 'รายเดือนในปีที่เลือก'
              }
            >
              <ActivityBars
                records={all}
                date={date}
                view={view}
                food={food}
                onChoose={chooseDate}
              />
            </JournalSection>
            {food ? (
              <MealMix meals={records.filter(isMeal)} />
            ) : (
              <JournalSection title="ความต่อเนื่องของคุณ" detail={scopedLabel}>
                <div className="consistency-number">
                  <strong>{longestRun(records.map((item) => item.date))}</strong>
                  <span>วันต่อเนื่องสูงสุดที่มีบันทึก</span>
                </div>
                <p className="journal-empty-copy">วันที่ว่างหมายถึงยังไม่มีบันทึก คุณย้อนกลับไปจดเพิ่มเติมได้เสมอ</p>
              </JournalSection>
            )}
            <p className="journal-footnote">
              <Check size={14} />
              สถิติจากบันทึกของคุณ · บันทึกอัตโนมัติ
            </p>
          </aside>
        </div>
      </div>
    </div>
  )
}

function MealOrbit({
  meals,
  date,
  onEdit,
  onFilter,
}: {
  meals: Meal[]
  date: string
  onEdit: Props['onEdit']
  onFilter: (type: string) => void
}) {
  const timed = meals.filter((meal) => meal.time)
  return (
    <div className="meal-orbit">
      <div className="meal-clock">
        <div className="meal-clock-face">
          <svg viewBox="0 0 280 280" aria-hidden="true">
            <circle cx="140" cy="140" r="113" className="clock-outline" />
            {Array.from({ length: 48 }, (_, i) => {
              const angle = (i / 48) * Math.PI * 2 - Math.PI / 2,
                inner = i % 2 === 0 ? 102 : 107
              return (
                <line
                  key={i}
                  x1={140 + Math.cos(angle) * inner}
                  y1={140 + Math.sin(angle) * inner}
                  x2={140 + Math.cos(angle) * 113}
                  y2={140 + Math.sin(angle) * 113}
                  className={i % 12 === 0 ? 'major-tick' : 'clock-tick'}
                />
              )
            })}
            {[0, 3, 6, 9, 12, 15, 18, 21].map((hour) => {
              const angle = (hour / 24) * Math.PI * 2 - Math.PI / 2
              return (
                <text
                  key={hour}
                  x={140 + Math.cos(angle) * 126}
                  y={140 + Math.sin(angle) * 126}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="clock-label"
                >
                  {String(hour).padStart(2, '0')}:00
                </text>
              )
            })}
          </svg>
          <img
            className="culinary-clock-dish"
            src={culinaryArt('donburi')}
            alt=""
            aria-hidden="true"
          />
          <div className="culinary-steam" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <div className="meal-clock-center">
            <Utensils size={20} />
            <strong>{meals.length}</strong>
            <span>รายการในวันนี้</span>
          </div>
          {timed.map((meal) => {
            const angle = (minutes(meal.time) / 1440) * Math.PI * 2 - Math.PI / 2
            return (
              <button
                type="button"
                key={meal.id}
                className={`meal-clock-point meal-tone-${meal.mealType}`}
                style={{
                  left: `${50 + Math.cos(angle) * 40.35}%`,
                  top: `${50 + Math.sin(angle) * 40.35}%`,
                }}
                onClick={() => onEdit({ kind: 'meal', id: meal.id })}
                aria-label={`${meal.title} เวลา ${meal.time}`}
                title={`${meal.time} · ${meal.title}`}
              >
                <span />
              </button>
            )
          })}
        </div>
        <p>
          {timed.length
            ? `${timed.length} รายการมีเวลา · แตะจุดเพื่อดู`
            : 'ใส่เวลามื้ออาหารเพื่อเห็นจุดบนหน้าปัด'}
        </p>
        {meals.length > timed.length && (
          <small>ยังไม่ระบุเวลา {meals.length - timed.length} รายการ</small>
        )}
      </div>
      {(Object.entries(mealLabels) as [Meal['mealType'], string][]).map(([type, label]) => {
        const list = meals.filter((meal) => meal.mealType === type)
        return (
          <section className={`orbit-meal orbit-${type}`} key={type} aria-label={label}>
            <div className="orbit-meal-heading">
              <span className={`meal-type-dot meal-tone-${type}`} />
              <h3>{label}</h3>
              <button
                type="button"
                aria-label={`เพิ่ม${label}`}
                onClick={() => onEdit({ kind: 'meal', date, mealType: type })}
              >
                <Plus size={15} />
              </button>
            </div>
            <button
              className="orbit-meal-content"
              type="button"
              onClick={() =>
                list.length ? onFilter(type) : onEdit({ kind: 'meal', date, mealType: type })
              }
            >
              {list.length ? (
                <>
                  <MealPicture meal={list[0]} className="orbit-food-art" decorative />
                  <strong>{list[0].title}</strong>
                  <span>
                    {list[0].time || 'ยังไม่ระบุเวลา'}
                    {list.length > 1 ? ` · อีก ${list.length - 1} รายการ` : ''}
                  </span>
                  <small className="orbit-meal-summary">
                    {list.length} รายการ ·{' '}
                    {foodTotals(list).calories === null
                      ? 'ยังไม่ระบุ kcal'
                      : `${number(foodTotals(list).calories!)} kcal${foodTotals(list).unknown ? ' ที่ระบุ' : ''}`}
                  </small>
                </>
              ) : (
                <>
                  <img
                    className="orbit-food-art culinary-illustration"
                    src={culinaryArt(
                      (
                        {
                          breakfast: 'omurice',
                          lunch: 'salmon-bento',
                          dinner: 'donburi',
                          snack: 'matcha-dessert',
                        } as const
                      )[type],
                    )}
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                  />
                  <Utensils size={19} />
                  <span>เก็บมื้อนี้ไว้</span>
                </>
              )}
              <ArrowUpRight size={14} className="orbit-link" />
            </button>
          </section>
        )
      })}
    </div>
  )
}

function TrainingDay({
  workouts,
  date,
  onEdit,
}: {
  workouts: Workout[]
  date: string
  onEdit: Props['onEdit']
}) {
  const sets = workouts.flatMap((item) => item.sets),
    total = sets.reduce((sum, value) => sum + value, 0)
  return (
    <JournalSection
      title="การฝึกของวันนี้"
      detail="ทุกท่า ทุกเซ็ต ในจังหวะของคุณ"
      className="pushup-day training-day"
    >
      <div className="pushup-body">
        <div className="pushup-total training-total">
          <Dumbbell size={28} />
          <strong>
            {number(total)}
            <small>ครั้ง</small>
          </strong>
          <p>
            {new Set(workouts.map(workoutTitle)).size} ท่า · {sets.length} เซ็ตที่บันทึกไว้
          </p>
          <Button variant="primary" onClick={() => onEdit({ kind: 'workout', date })}>
            <Plus size={16} />
            บันทึกท่าที่เล่น
          </Button>
          <Button onClick={() => onEdit({ kind: 'workout', date, activity: 'วิดพื้น', sets: [30] })}>
            <Plus size={16} />
            จดวิดพื้น 30 ครั้ง
          </Button>
        </div>
        <div className="training-context">
          <h3>เลือกท่าที่จะจด</h3>
          <p>มีท่าเพิ่มเติมแยกตามกล้ามเนื้อในแบบบันทึก และพิมพ์ท่าเองได้</p>
          <div className="training-shortcuts">
            {trainingGroups.map((group) => (
              <button
                type="button"
                key={group.name}
                onClick={() => onEdit({ kind: 'workout', date, activity: group.exercises[0] })}
              >
                <small>{group.name}</small>
                <strong>{group.exercises[0]}</strong>
                <Plus size={15} />
              </button>
            ))}
          </div>
          {!!workouts.length && (
            <div className="training-today-list" aria-label="ท่าที่เล่นวันนี้">
              {workouts.map((workout) => (
                <button
                  type="button"
                  key={workout.id}
                  onClick={() => onEdit({ kind: 'workout', id: workout.id })}
                >
                  <strong>{workoutTitle(workout)}</strong>
                  <span>
                    {workout.sets.length} เซ็ต · {workout.sets.join(' / ') || 'ไม่ระบุครั้ง'}
                    {workout.loadKg != null ? ` · ${workout.loadKg} กก.` : ''}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </JournalSection>
  )
}

function HealthCalendar({
  records,
  date,
  today,
  food,
  year,
  onDay,
  onMonth,
}: {
  records: RecordItem[]
  date: string
  today: string
  food: boolean
  year: boolean
  onDay: (date: string) => void
  onMonth: (date: string) => void
}) {
  const grouped = new Map<string, RecordItem[]>()
  for (const record of records) {
    const values = grouped.get(record.date) || []
    values.push(record)
    grouped.set(record.date, values)
  }
  const months = year
    ? Array.from(
        { length: 12 },
        (_, i) => `${date.slice(0, 4)}-${String(i + 1).padStart(2, '0')}-01`,
      )
    : [date]
  return (
    <div className={year ? 'health-year-calendar' : 'health-month-calendar'}>
      {months.map((month) => {
        const monthRows = records.filter((record) => record.date.startsWith(month.slice(0, 7)))
        return (
          <div
            className={`health-calendar-month ${year ? 'compact-health-month' : ''}`}
            key={month}
          >
            {year && (
              <button
                className="health-month-title"
                type="button"
                aria-label={`เปิดเดือน${formatDate(month, { month: 'long', year: 'numeric' })}`}
                onClick={() => onMonth(month)}
              >
                <strong>{formatDate(month, { month: 'long' })}</strong>
                <span>
                  {new Set(monthRows.map((item) => item.date)).size} วันที่มีบันทึก
                  <ArrowUpRight size={13} />
                </span>
              </button>
            )}
            <div className="health-weekdays">
              {weekdays.map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>
            <div className="health-calendar-days">
              {monthDates(month).map((day) => {
                const rows = grouped.get(day) || [],
                  outside = day.slice(0, 7) !== month.slice(0, 7),
                  mealRows = rows.filter(isMeal),
                  energy = foodTotals(mealRows)
                const reps = rows.reduce((sum, row) => sum + (isMeal(row) ? 0 : totalReps(row)), 0)
                return (
                  <button
                    key={day}
                    type="button"
                    className={`${outside ? 'outside' : ''} ${day === today ? 'is-today' : ''} ${day === date ? 'is-selected' : ''} heat-${Math.min(3, rows.length)}`}
                    aria-label={`${formatDate(day, { day: 'numeric', month: 'long', year: 'numeric' })} ${rows.length} รายการ${!food && reps ? ` ${reps} ครั้ง` : ''}`}
                    onClick={() => onDay(day)}
                  >
                    <strong>{parseDate(day).getDate()}</strong>
                    {!year && (
                      <>
                        <span>
                          {rows.length ? `${rows.length} ${food ? 'รายการ' : 'กิจกรรม'}` : '—'}
                        </span>
                        {rows.length > 0 && (
                          <small>
                            {food
                              ? energy.calories === null
                                ? 'ยังไม่ระบุ kcal'
                                : `${number(energy.calories)} kcal${energy.unknown ? ' *' : ''}`
                              : reps
                                ? `${number(reps)} ครั้ง`
                                : 'จดกิจกรรมแล้ว'}
                          </small>
                        )}
                        {!year && food && mealRows.some((meal) => meal.photoId) && (
                          <Camera size={12} className="calendar-photo-mark" />
                        )}
                      </>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
      <p className="health-calendar-legend">
        <span className="heat-1" />
        <span className="heat-2" />
        <span className="heat-3" />
        สีเข้มขึ้นตามจำนวนรายการ · ช่องว่างคือยังไม่มีบันทึก{food && !year ? ' · * แคลอรียังไม่ครบ' : ''}
      </p>
    </div>
  )
}

function ActivityBars({
  records,
  date,
  view,
  food,
  onChoose,
}: {
  records: RecordItem[]
  date: string
  view: View
  food: boolean
  onChoose: (date: string, view: View) => void
}) {
  const count =
    view === 'day'
      ? 7
      : view === 'month'
        ? new Date(parseDate(date).getFullYear(), parseDate(date).getMonth() + 1, 0).getDate()
        : 12
  const values = Array.from({ length: count }, (_, index) => {
    const key =
      view === 'day'
        ? addDays(date, index - 6)
        : view === 'month'
          ? `${date.slice(0, 7)}-${String(index + 1).padStart(2, '0')}`
          : `${date.slice(0, 4)}-${String(index + 1).padStart(2, '0')}`
    const rows = records.filter((item) => item.date.startsWith(key)),
      value = food
        ? rows.length
        : rows.reduce((sum, row) => sum + (isMeal(row) ? 0 : totalReps(row)), 0)
    return {
      key,
      rows: rows.length,
      value,
      label: view === 'year' ? String(index + 1) : String(parseDate(key).getDate()),
    }
  })
  const max = Math.max(1, ...values.map((item) => item.value))
  return (
    <>
      <div className="journal-chart-scale">
        <span>
          {number(max)} {food ? 'รายการ' : 'ครั้ง'}
        </span>
        <span>0</span>
      </div>
      <div
        className={`journal-bars ${view === 'month' ? 'dense-bars' : ''}`}
        style={{ gridTemplateColumns: `repeat(${values.length},minmax(0,1fr))` }}
      >
        {values.map((item, index) => (
          <button
            type="button"
            key={item.key}
            aria-label={`${view === 'year' ? `เดือน ${item.label}` : formatDate(item.key)} ${item.value} ${food ? 'รายการ' : 'ครั้ง'} จาก ${item.rows} บันทึก`}
            title={`${item.key} · ${item.value} ${food ? 'รายการ' : 'ครั้ง'} · ${item.rows} บันทึก`}
            onClick={() =>
              onChoose(
                view === 'year' ? item.key + '-01' : item.key,
                view === 'year' ? 'month' : 'day',
              )
            }
          >
            <span className="journal-bar-track">
              <span
                style={{ height: `${(item.value / max) * 100}%` }}
                className={item.key === date || item.key === date.slice(0, 7) ? 'selected-bar' : ''}
              />
            </span>
            <small>
              {view !== 'month' || index === 0 || (index + 1) % 5 === 0 || index === count - 1
                ? item.label
                : ''}
            </small>
          </button>
        ))}
      </div>
      <p className="journal-chart-caption">
        {view === 'year' ? 'เดือน' : 'วันที่'} · แตะแท่งเพื่อเปิดดู
        {!food && (
          <>
            <br />
            กิจกรรมที่ไม่ได้ระบุจำนวนครั้งดูได้ในปฏิทิน
          </>
        )}
      </p>
    </>
  )
}

function MealMix({ meals }: { meals: Meal[] }) {
  return (
    <JournalSection title="มื้อที่บันทึก" detail="สัดส่วนตามช่วงที่เลือก">
      <div className="meal-mix-track">
        {Object.keys(mealLabels).map((type) => {
          const count = meals.filter((meal) => meal.mealType === type).length
          return count ? (
            <span
              key={type}
              className={`meal-tone-${type}`}
              style={{ flexGrow: count }}
              title={`${mealLabels[type as Meal['mealType']]} ${count}`}
            />
          ) : null
        })}
      </div>
      <ul className="meal-mix-legend">
        {Object.entries(mealLabels).map(([type, label]) => (
          <li key={type}>
            <span className={`meal-type-dot meal-tone-${type}`} />
            {label}
            <b>{meals.filter((meal) => meal.mealType === type).length}</b>
          </li>
        ))}
      </ul>
    </JournalSection>
  )
}

function History({
  items,
  food,
  date,
  showDate,
  onEdit,
}: {
  items: RecordItem[]
  food: boolean
  date: string
  showDate: boolean
  onEdit: Props['onEdit']
}) {
  const [limit, setLimit] = useState(40)
  return (
    <>
      {items.length ? (
        <div className="journal-record-list">
          {items.slice(0, limit).map((item) => (
            <button
              type="button"
              className={`journal-record ${food ? 'meal-item' : 'workout-row'}`}
              key={item.id}
              onClick={() => onEdit({ kind: food ? 'meal' : 'workout', id: item.id })}
            >
              <span className="journal-record-time">
                {showDate && <small>{formatDate(item.date)}</small>}
                {item.time || 'ไม่ระบุเวลา'}
              </span>
              {isMeal(item) ? (
                <MealPicture meal={item} className="journal-food-photo" />
              ) : (
                <span className="journal-activity-icon">
                  <Dumbbell size={22} />
                </span>
              )}
              <span className="journal-record-copy">
                <strong>{isMeal(item) ? item.title : workoutTitle(item)}</strong>
                <small>
                  {isMeal(item)
                    ? mealLabels[item.mealType]
                    : item.sets.length
                      ? `${item.sets.length} เซ็ต · ${item.sets.join(' + ')} ครั้ง`
                      : item.duration
                        ? `${item.duration} นาที`
                        : 'กิจกรรมที่คุณจดไว้'}
                </small>
                {!isMeal(item) && item.loadKg != null && <small>น้ำหนักที่ใช้ {item.loadKg} กก.</small>}
                {isMeal(item) && !item.photoId && (
                  <small className="culinary-image-caption">ภาพประกอบ</small>
                )}
                {item.notes && <p>{item.notes}</p>}
              </span>
              <span className="journal-record-value">
                {isMeal(item)
                  ? item.calories === null
                    ? 'ยังไม่ระบุ kcal'
                    : `${number(item.calories)} kcal`
                  : totalReps(item)
                    ? `${number(totalReps(item))} ครั้ง`
                    : item.duration
                      ? `${item.duration} นาที`
                      : 'รายละเอียด'}
                <ArrowUpRight size={14} />
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="journal-empty">
          {food ? <Utensils size={24} /> : <Dumbbell size={24} />}
          <div>
            <h3>{food ? 'เก็บมื้ออาหารแรกของวันนี้' : 'วันนี้ได้ขยับแบบไหนบ้าง'}</h3>
            <p>
              {food
                ? 'เพิ่มชื่อ รูป และเวลา แล้วกลับมาดูภาพรวมของคุณได้'
                : 'เขียนชื่อกิจกรรมและเซ็ตได้เอง ไม่ต้องคำนวณแคลอรี'}
            </p>
          </div>
          <Button onClick={() => onEdit({ kind: food ? 'meal' : 'workout', date })}>
            {food ? 'บันทึกอาหารมื้อแรก' : 'บันทึกกิจกรรมแรก'}
          </Button>
        </div>
      )}
      {items.length > limit && (
        <Button className="journal-load-more" onClick={() => setLimit(limit + 40)}>
          แสดงเพิ่มอีก {Math.min(40, items.length - limit)} รายการ · เห็นแล้ว {limit}/{items.length}
        </Button>
      )}
    </>
  )
}
