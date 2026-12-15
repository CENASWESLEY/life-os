import { z } from 'zod'
import { addDays, dateKey, minutes, nextDate, validDate } from './dates'
import { validAppearanceSlot } from './appearance'

const idSchema = z.string().min(1).max(100)
const dateSchema = z.string().refine((value) => value === '' || validDate(value), 'วันที่ไม่ถูกต้อง')
const timeSchema = z
  .string()
  .refine((value) => value === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(value), 'เวลาไม่ถูกต้อง')
const titleSchema = z.string().trim().min(1).max(200)
const timestampSchema = z.iso.datetime()
export const areas = ['ชีวิตส่วนตัว', 'งาน', 'การเรียนรู้', 'สุขภาพ', 'การเงิน', 'ครอบครัว', 'อื่น ๆ'] as const
export const quadrants = [
  { id: 'do', title: 'สำคัญ · เร่งด่วน', action: 'ทำก่อน', tone: 'urgent' },
  { id: 'schedule', title: 'สำคัญ · ไม่เร่งด่วน', action: 'กันเวลาให้สิ่งนี้', tone: 'important' },
  { id: 'delegate', title: 'ไม่สำคัญ · เร่งด่วน', action: 'มอบหมายหรือลดขอบเขต', tone: 'delegate' },
  { id: 'eliminate', title: 'ไม่สำคัญ · ไม่เร่งด่วน', action: 'พักไว้หรือตัดออก', tone: 'quiet' },
] as const
export const recurrenceLabels = {
  none: 'ไม่ทำซ้ำ',
  daily: 'ทุกวัน',
  weekly: 'ทุกสัปดาห์',
  monthly: 'ทุกเดือน',
}

export const taskSchema = z
  .object({
    id: idSchema,
    title: titleSchema,
    description: z.string().max(50000),
    area: z.enum(areas),
    quadrant: z.enum(['inbox', 'do', 'schedule', 'delegate', 'eliminate']),
    dueDate: dateSchema,
    plannedDate: dateSchema,
    startTime: timeSchema,
    duration: z.number().int().min(5).max(720),
    goalId: z.string().max(100),
    recurrence: z.enum(['none', 'daily', 'weekly', 'monthly']),
    done: z.boolean(),
    seriesId: z.string().max(100).default(''),
    completedAt: timestampSchema.or(z.literal('')),
    createdAt: timestampSchema,
  })
  .refine(
    (t) => !t.startTime || (!!t.plannedDate && minutes(t.startTime) + t.duration <= 1440),
    'ช่วงเวลาของงานไม่ถูกต้อง',
  )

export const eventSchema = z
  .object({
    id: idSchema,
    title: titleSchema,
    date: dateSchema.refine(Boolean),
    startTime: timeSchema.refine(Boolean),
    endTime: timeSchema.refine(Boolean),
    description: z.string().max(50000),
    area: z.enum(areas),
    createdAt: timestampSchema,
  })
  .refine((e) => minutes(e.endTime) > minutes(e.startTime), 'เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่ม')

export const goalSchema = z.object({
  id: idSchema,
  title: titleSchema,
  description: z.string().max(50000),
  area: z.enum(areas),
  target: z.number().positive().max(100000000),
  current: z.number().nonnegative().max(100000000),
  unit: z.string().trim().min(1).max(30),
  deadline: dateSchema,
  weeklyMinutes: z.number().int().min(0).max(10080),
  createdAt: timestampSchema,
})

export const noteSchema = z.object({
  id: idSchema,
  title: titleSchema,
  body: z.string().max(100000),
  kind: z.enum(['note', 'interest', 'someday']),
  area: z.enum(areas),
  goalId: z.string().max(100),
  updatedAt: timestampSchema,
})

export const workoutSchema = z.object({
  id: idSchema,
  date: dateSchema.refine(Boolean),
  activity: z.string().trim().min(1).max(80),
  duration: z.number().int().min(0).max(1440).default(0),
  weight: z.number().min(20).max(400).nullable().default(null),
  met: z.number().min(1).max(25).nullable().default(null),
  sets: z.array(z.number().int().min(1).max(10000)).max(100).default([]),
  loadKg: z.number().min(0).max(2000).nullable().optional(),
  time: timeSchema.default(''),
  notes: z.string().max(10000),
  createdAt: timestampSchema,
})
export const mealSchema = z.object({
  id: idSchema,
  date: dateSchema.refine(Boolean),
  title: titleSchema,
  mealType: z.enum(['breakfast', 'lunch', 'dinner', 'snack']),
  time: timeSchema.default(''),
  calories: z.number().int().min(0).max(20000).nullable(),
  photoId: z.string().max(100),
  notes: z.string().max(10000),
  createdAt: timestampSchema,
})
/** Backward-compatible appearance and profile settings; all new fields have legacy-safe defaults. */
export const preferencesSchema = z.object({
  profileName: z.string().trim().min(1).max(80).default('Supavit Mungmalee'),
  profilePhotoId: z.string().max(100).default(''),
  profilePhotoPosition: z.number().min(0).max(100).default(25),
  profilePhotoZoom: z.number().min(1).max(4).default(2.2),
  backgroundOpacity: z.number().min(0).max(1).default(0.75),
  wallpaperMode: z.enum(['ambient', 'royal']).default('ambient'),
  backgroundImages: z
    .record(z.string(), z.string().min(1).max(100))
    .refine(
      (images) =>
        Object.keys(images).length <= 64 && Object.keys(images).every(validAppearanceSlot),
    )
    .default({}),
  backgroundPositions: z
    .record(z.string(), z.number().min(0).max(100))
    .refine(
      (positions) =>
        Object.keys(positions).length <= 64 && Object.keys(positions).every(validAppearanceSlot),
    )
    .default({}),
  backgroundFrames: z
    .record(
      z.string(),
      z.object({
        x: z.number().min(0).max(100),
        y: z.number().min(0).max(100),
        zoom: z.number().min(1).max(4),
      }),
    )
    .refine(
      (frames) =>
        Object.keys(frames).length <= 64 && Object.keys(frames).every(validAppearanceSlot),
    )
    .default({}),
  theme: z.enum(['ivory', 'gold', 'aurora']).default('ivory'),
  wallpaper: z.boolean().default(true),
  motion: z.boolean().default(true),
})
/** Validate one saved local-calendar journal entry; its ID must equal daily-YYYY-MM-DD. */
export const journalSchema = z
  .object({
    id: idSchema,
    date: dateSchema.refine(Boolean),
    title: z.string().trim().max(200),
    body: z.string().max(100000),
    mood: z.enum(['', 'great', 'good', 'neutral', 'low', 'hard']),
    highlight: z.string().trim().max(1000),
    createdAt: timestampSchema,
    updatedAt: timestampSchema,
  })
  .refine((entry) => entry.id === `daily-${entry.date}`, 'รหัสบันทึกต้องตรงกับวันที่')
  .refine(
    (entry) => Boolean(entry.body.trim() || entry.title || entry.highlight || entry.mood),
    'เขียนบันทึกหรือเลือกอารมณ์ก่อนบันทึก',
  )
/** Validate editable annual drafts, including deterministic years and unique checklist identities. */
export const annualReviewDraftSchema = z
  .object({
    id: idSchema,
    year: z.number().int().min(1900).max(9999),
    reflection: z.string().max(100000),
    wins: z.string().max(10000),
    lessons: z.string().max(10000),
    goals: z
      .array(z.object({ id: idSchema, title: z.string().max(200), done: z.boolean() }))
      .max(200),
    createdAt: timestampSchema,
    updatedAt: timestampSchema,
  })
  .superRefine((entry, ctx) => {
    if (entry.id !== `annual-${entry.year}`)
      ctx.addIssue({ code: 'custom', path: ['id'], message: 'รหัสรีวิวต้องตรงกับปี' })
    if (new Set(entry.goals.map((goal) => goal.id)).size !== entry.goals.length)
      ctx.addIssue({ code: 'custom', path: ['goals'], message: 'มีรหัสเป้าหมายซ้ำ' })
  })
/** Saved annual reviews require written content or at least one named yearly intention. */
export const annualReviewSchema = annualReviewDraftSchema
  .refine(
    (entry) =>
      Boolean(
        entry.reflection.trim() || entry.wins.trim() || entry.lessons.trim() || entry.goals.length,
      ),
    'เขียนรีวิวหรือเพิ่มเป้าหมายก่อนบันทึก',
  )
  .refine((entry) => entry.goals.every((goal) => Boolean(goal.title.trim())), 'กรอกชื่อเป้าหมายให้ครบ')

/** Validate schema version 1, unique record IDs and goal references; missing legacy collections use defaults. */
export const dataSchema = z
  .object({
    version: z.literal(1),
    tasks: z.array(taskSchema).max(20000),
    events: z.array(eventSchema).max(20000),
    goals: z.array(goalSchema).max(5000),
    notes: z.array(noteSchema).max(20000),
    workouts: z.array(workoutSchema).max(20000).default([]),
    meals: z.array(mealSchema).max(20000).default([]),
    journal: z.array(journalSchema).max(40000).default([]),
    annualReviews: z.array(annualReviewSchema).max(8100).default([]),
    preferences: preferencesSchema.default(() => preferencesSchema.parse({})),
    review: z.object({
      reflection: z.string().max(50000),
      intention: z.string().max(50000),
      savedAt: timestampSchema.or(z.literal('')),
    }),
  })
  .superRefine((data, ctx) => {
    for (const key of [
      'tasks',
      'events',
      'goals',
      'notes',
      'workouts',
      'meals',
      'journal',
      'annualReviews',
    ] as const) {
      const ids = data[key].map((item) => item.id)
      if (new Set(ids).size !== ids.length)
        ctx.addIssue({ code: 'custom', path: [key], message: 'มีรหัสข้อมูลซ้ำ' })
    }
    const goals = new Set(data.goals.map((goal) => goal.id))
    for (const item of [...data.tasks, ...data.notes]) {
      if (item.goalId && !goals.has(item.goalId))
        ctx.addIssue({ code: 'custom', message: 'ไม่พบเป้าหมายที่อ้างอิง' })
    }
  })

export type Task = z.infer<typeof taskSchema>
export type LifeEvent = z.infer<typeof eventSchema>
export type Goal = z.infer<typeof goalSchema>
export type Note = z.infer<typeof noteSchema>
export type LifeData = z.infer<typeof dataSchema>
export type Workout = z.infer<typeof workoutSchema>
export type Meal = z.infer<typeof mealSchema>
export type JournalEntry = z.infer<typeof journalSchema>
export type AnnualReview = z.infer<typeof annualReviewSchema>
export type Page =
  | 'overview'
  | 'today'
  | 'calendar'
  | 'tasks'
  | 'goals'
  | 'library'
  | 'exercise'
  | 'food'
  | 'journal'
export type EntryKind = 'task' | 'event' | 'goal' | 'note'
export type AgendaEntry = {
  id: string
  source: 'task' | 'event'
  title: string
  date: string
  start: number
  end: number
  area: string
  goalId: string
  done: boolean
}

/** Create an immutable browser-generated identity for a new record or uploaded photo. */
export const uid = () => crypto.randomUUID()
/** Create an independent empty dataset with defaults for the current schema version. */
export function emptyData(): LifeData {
  return {
    version: 1,
    tasks: [],
    events: [],
    goals: [],
    notes: [],
    workouts: [],
    meals: [],
    journal: [],
    annualReviews: [],
    preferences: preferencesSchema.parse({}),
    review: { reflection: '', intention: '', savedAt: '' },
  }
}

/** Create an unsaved task with a unique identity and no inferred deadline or completion time. */
export function newTask(): Task {
  const id = uid()
  return {
    id,
    seriesId: id,
    title: '',
    description: '',
    area: 'ชีวิตส่วนตัว',
    quadrant: 'inbox',
    dueDate: '',
    plannedDate: '',
    startTime: '',
    duration: 30,
    goalId: '',
    recurrence: 'none',
    done: false,
    completedAt: '',
    createdAt: new Date().toISOString(),
  }
}

/** Toggle completion and create at most one next recurring occurrence when closing a task.
 * Reopening clears completedAt; it does not delete an already-created next occurrence. */
export function toggleTask(data: LifeData, id: string, today = dateKey()): LifeData {
  const task = data.tasks.find((item) => item.id === id)
  if (!task) return data
  const done = !task.done
  const seriesId = task.seriesId || task.id
  const tasks = data.tasks.map((item) =>
    item.id === id
      ? { ...item, seriesId, done, completedAt: done ? new Date().toISOString() : '' }
      : item,
  )
  if (done && task.recurrence !== 'none') {
    const date = nextDate(task.plannedDate || task.dueDate || today, task.recurrence)
    const existing = tasks.some(
      (item) => item.id !== id && item.seriesId === seriesId && item.plannedDate === date,
    )
    if (!existing)
      tasks.push({
        ...task,
        seriesId,
        id: uid(),
        done: false,
        completedAt: '',
        plannedDate: date,
        dueDate: task.dueDate ? nextDate(task.dueDate, task.recurrence) : '',
        createdAt: new Date().toISOString(),
      })
  }
  return { ...data, tasks }
}

/** Project dated events and explicitly scheduled tasks into calendar intervals. */
export function agendaEntries(data: LifeData): AgendaEntry[] {
  return [
    ...data.events.map((event) => ({
      id: event.id,
      source: 'event' as const,
      title: event.title,
      date: event.date,
      start: minutes(event.startTime),
      end: minutes(event.endTime),
      area: event.area,
      goalId: '',
      done: false,
    })),
    ...data.tasks
      .filter((task) => task.plannedDate && task.startTime)
      .map((task) => ({
        id: task.id,
        source: 'task' as const,
        title: task.title,
        date: task.plannedDate,
        start: minutes(task.startTime),
        end: minutes(task.startTime) + task.duration,
        area: task.area,
        goalId: task.goalId,
        done: task.done,
      })),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start || a.end - b.end)
}

/** Return IDs of overlapping entries; touching endpoints do not conflict. */
export function conflictingEntries(entries: AgendaEntry[]): Set<string> {
  const conflicts = new Set<string>()
  const active = entries.filter((entry) => !entry.done)
  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i],
        b = active[j]
      if (a.date === b.date && a.start < b.end && b.start < a.end) {
        conflicts.add(a.id)
        conflicts.add(b.id)
      }
    }
  }
  return conflicts
}

/** Create opt-in sample records relative to a local calendar date. */
export function demoData(today = dateKey()): LifeData {
  const data = emptyData(),
    now = new Date().toISOString(),
    goalId = uid()
  data.goals = [
    {
      id: goalId,
      title: 'ใช้ภาษาอังกฤษได้มั่นใจขึ้น',
      description: 'ฝึกสนทนาเรื่องในชีวิตประจำวัน ครั้งละ 30 นาที',
      area: 'การเรียนรู้',
      target: 12,
      current: 4,
      unit: 'บท',
      deadline: addDays(today, 60),
      weeklyMinutes: 120,
      createdAt: now,
    },
    {
      id: uid(),
      title: 'อ่านหนังสือ 6 เล่ม',
      description: 'อ่านในเรื่องที่สนใจ โดยไม่ต้องรีบ',
      area: 'ชีวิตส่วนตัว',
      target: 6,
      current: 2,
      unit: 'เล่ม',
      deadline: addDays(today, 90),
      weeklyMinutes: 90,
      createdAt: now,
    },
  ]
  data.tasks = [
    {
      ...newTask(),
      title: 'วางแผนเดือนถัดไป',
      quadrant: 'schedule',
      plannedDate: today,
      startTime: '13:00',
      dueDate: addDays(today, 2),
      duration: 60,
    },
    {
      ...newTask(),
      title: 'ชำระบัตรเครดิต',
      area: 'การเงิน',
      quadrant: 'do',
      plannedDate: today,
      dueDate: today,
      duration: 10,
    },
    {
      ...newTask(),
      title: 'ฝึกสนทนาภาษาอังกฤษ',
      area: 'การเรียนรู้',
      quadrant: 'schedule',
      plannedDate: today,
      startTime: '16:00',
      duration: 30,
      goalId,
    },
    {
      ...newTask(),
      title: 'ตอบอีเมลยืนยันนัด',
      area: 'งาน',
      quadrant: 'delegate',
      dueDate: addDays(today, 1),
      duration: 10,
    },
    { ...newTask(), title: 'จัดไฟล์ภาพหน้าจอเก่า', quadrant: 'eliminate', duration: 20 },
    { ...newTask(), title: 'เลือกคอร์สภาษาอังกฤษ', area: 'การเรียนรู้', goalId },
  ]
  data.events = [
    {
      id: uid(),
      title: 'คุยเรื่องโปรเจกต์ใหม่',
      description: 'วิดีโอคอล',
      date: today,
      startTime: '10:00',
      endTime: '10:30',
      area: 'งาน',
      createdAt: now,
    },
    {
      id: uid(),
      title: 'มื้อเย็นกับครอบครัว',
      description: '',
      date: today,
      startTime: '18:00',
      endTime: '19:00',
      area: 'ครอบครัว',
      createdAt: now,
    },
    {
      id: uid(),
      title: 'นัดตรวจฟัน',
      description: '',
      date: addDays(today, 2),
      startTime: '11:00',
      endTime: '12:00',
      area: 'สุขภาพ',
      createdAt: now,
    },
  ]
  data.notes = [
    {
      id: uid(),
      title: 'ไอเดียทริปเชียงใหม่',
      body: 'อยากลองใช้เวลาช้า ๆ ที่เชียงใหม่สัก 4 วัน\n\nเดินเล่นย่านวัดเกต\nแวะร้านกาแฟและร้านหนังสือ\nเผื่อหนึ่งวันที่ไม่มีแผน\n\nยังไม่ต้องกำหนดวัน เก็บไว้เลือกช่วงที่พร้อม',
      kind: 'interest',
      area: 'ชีวิตส่วนตัว',
      goalId: '',
      updatedAt: now,
    },
    {
      id: uid(),
      title: 'สิ่งที่ได้เรียนรู้สัปดาห์นี้',
      body: 'สิ่งที่ทำได้ดี\nเริ่มกันเวลาให้ภาษาอังกฤษได้จริง\n\nสิ่งที่อยากปรับ\nเผื่อเวลาระหว่างนัดให้มากขึ้น',
      kind: 'note',
      area: 'ชีวิตส่วนตัว',
      goalId: '',
      updatedAt: now,
    },
    {
      id: uid(),
      title: 'ลองเรียนเซรามิก',
      body: 'ลองคลาสปั้นถ้วยเซรามิกสักครั้ง\nชอบงานที่ได้ใช้มือและไม่ต้องดูหน้าจอ',
      kind: 'someday',
      area: 'ชีวิตส่วนตัว',
      goalId: '',
      updatedAt: now,
    },
  ]
  return data
}
