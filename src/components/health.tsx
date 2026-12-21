import { TimeInput } from './time-input'
import { FormPages } from './paging'
import { useEffect, useRef, useState } from 'react'
import { Camera } from 'lucide-react'
import type { FormEvent } from 'react'
import type { LifeData, Meal, Workout } from '../lib/model'
import { mealSchema, uid, workoutSchema } from '../lib/model'
import { mealLabels } from '../lib/fitness'
import { parseSets, workoutTitle } from '../lib/health-insights'
import { trainingGroups, trainingNames } from '../lib/training'
import { photoScope, preparePhoto, putPhoto } from '../lib/photos'
import { Button, EditorChangeNotice, Modal } from './ui'
import { Field, Footer } from './editors'
import { StoredPhoto } from './photo'

export type HealthTarget = {
  kind: 'workout' | 'meal'
  id?: string
  date?: string
  mealType?: Meal['mealType']
  title?: string
  activity?: string
  sets?: number[]
}

/** Render the manual meal/workout editor while keeping image blobs separate from record references. */
export function HealthEditor({
  target,
  data,
  today,
  onClose,
  onSave,
  onDelete,
  conflict,
  onReload,
}: {
  target: HealthTarget
  data: LifeData
  today: string
  onClose: () => void
  onSave: (kind: HealthTarget['kind'], entry: Workout | Meal) => void
  onDelete: (kind: HealthTarget['kind'], id: string) => void
  conflict?: boolean
  onReload: () => void
}) {
  return (
    <Modal
      title={target.kind === 'workout' ? 'บันทึกการออกกำลังกาย' : 'บันทึกอาหาร'}
      onClose={onClose}
      drawer={!!target.id}
    >
      {conflict && <EditorChangeNotice onReload={onReload} />}
      {target.kind === 'workout' ? (
        <WorkoutForm
          target={target}
          data={data}
          today={today}
          onClose={onClose}
          onSave={onSave}
          onDelete={onDelete}
        />
      ) : (
        <MealForm
          target={target}
          data={data}
          today={today}
          onClose={onClose}
          onSave={onSave}
          onDelete={onDelete}
        />
      )}
    </Modal>
  )
}
type HealthFormProps = {
  target: HealthTarget
  data: LifeData
  today: string
  onClose: () => void
  onSave: (kind: HealthTarget['kind'], entry: Workout | Meal) => void
  onDelete: (kind: HealthTarget['kind'], id: string) => void
}

function WorkoutForm({ target, data, today, onClose, onSave, onDelete }: HealthFormProps) {
  const existing = data.workouts.find((workout) => workout.id === target.id)
  const [activity, setActivity] = useState(
    existing ? workoutTitle(existing) : target.activity || '',
  )
  const [date, setDate] = useState(existing?.date || target.date || today)
  const [time, setTime] = useState(existing?.time || '')
  const [setsText, setSetsText] = useState((existing?.sets || target.sets || []).join(', '))
  const [duration, setDuration] = useState(existing?.duration ? String(existing.duration) : '')
  const [loadKg, setLoadKg] = useState(existing?.loadKg == null ? '' : String(existing.loadKg))
  const [notes, setNotes] = useState(existing?.notes || ''),
    [error, setError] = useState('')
  const sets = parseSets(setsText)
  function submit(event: FormEvent) {
    event.preventDefault()
    if (sets === null) {
      setError('ใส่จำนวนครั้งแต่ละเซ็ตเป็นเลขจำนวนเต็ม 1–10,000 คั่นด้วยจุลภาค เช่น 30, 30')
      return
    }
    const parsed = workoutSchema.safeParse({
      id: existing?.id || uid(),
      date,
      time,
      activity,
      sets,
      loadKg: loadKg.trim() ? Number(loadKg) : null,
      duration: duration.trim() ? Number(duration) : 0,
      weight: existing?.weight ?? null,
      met: existing?.met ?? null,
      notes,
      createdAt: existing?.createdAt || new Date().toISOString(),
    })
    if (!parsed.success) {
      setError('ตรวจชื่อกิจกรรม วันที่ จำนวนครั้ง และน้ำหนักอีกครั้ง')
      return
    }
    onSave('workout', parsed.data)
  }
  return (
    <FormPages onSubmit={submit}>
      <Field label="เลือกท่าเวท" hint="เลือกชื่อท่า หรือพิมพ์ชื่อของคุณเองด้านล่าง · ระบุเซ็ตตามที่ทำจริง">
        <select
          value={trainingNames.includes(activity) ? activity : ''}
          onChange={(event) => {
            if (event.target.value) setActivity(event.target.value)
          }}
        >
          <option value="">พิมพ์ท่าเอง / กิจกรรมอื่น</option>
          {trainingGroups.map((group) => (
            <optgroup key={group.name} label={group.name}>
              {group.exercises.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </Field>
      <Field label="ชื่อกิจกรรม">
        <input
          autoFocus
          required
          maxLength={80}
          value={activity}
          onChange={(event) => setActivity(event.target.value)}
          placeholder="เช่น Bench Press, Squat หรือชื่อท่าที่คุณใช้"
          list="workout-names"
        />
      </Field>
      <datalist id="workout-names">
        {[...new Set([...trainingNames, 'เดิน', 'ยืดเหยียด', ...data.workouts.map(workoutTitle)])].map(
          (name) => (
            <option key={name} value={name} />
          ),
        )}
      </datalist>
      <div className="workout-presets">
        <span>ใช้ค่าที่คุณเล่นบ่อย</span>
        <div className="button-row">
          <Button
            onClick={() => {
              setActivity('วิดพื้น')
              setSetsText('30')
            }}
          >
            วิดพื้น 1 เซ็ต × 30
          </Button>
          <Button
            onClick={() => {
              setActivity('วิดพื้น')
              setSetsText('30, 30, 30, 30')
            }}
          >
            วิดพื้น 4 เซ็ต × 30
          </Button>
        </div>
      </div>
      <div className="field-grid">
        <Field label="วันที่ออกกำลังกาย">
          <input
            type="date"
            required
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </Field>
        <Field label="เวลาออกกำลังกาย" hint="เว้นว่างได้">
          <TimeInput value={time} onChange={(event) => setTime(event.target.value)} />
        </Field>
      </div>
      <Field
        label="จำนวนครั้งในแต่ละเซ็ต"
        hint="คั่นแต่ละเซ็ตด้วยจุลภาค เช่น 12, 10, 8 · เว้นว่างได้สำหรับกิจกรรมอื่น"
      >
        <input
          value={setsText}
          onChange={(event) => setSetsText(event.target.value)}
          maxLength={1000}
          placeholder="12, 10, 8"
        />
      </Field>
      <span className="sets-preview" aria-live="polite">
        {sets === null
          ? 'ตรวจจำนวนครั้งอีกครั้ง'
          : sets.length
            ? sets.length + ' เซ็ต · ' + sets.reduce((sum, value) => sum + value, 0) + ' ครั้ง'
            : 'จดชื่อกิจกรรมและรายละเอียดได้โดยไม่ต้องระบุเซ็ต'}
      </span>
      <Field
        label="น้ำหนักที่ใช้ (กก.)"
        hint="ไม่จำเป็นต้องกรอก · ต่อดัมเบลหนึ่งข้าง หรือรวมบาร์ตามที่คุณจด · หากเปลี่ยนน้ำหนักให้แยกบันทึก"
      >
        <input
          type="number"
          min={0}
          max={2000}
          step="any"
          value={loadKg}
          onChange={(event) => setLoadKg(event.target.value)}
          placeholder="เช่น 12.5"
        />
      </Field>
      <Field label="ระยะเวลา (นาที)" hint="ไม่จำเป็นต้องกรอก">
        <input
          type="number"
          min={1}
          max={1440}
          value={duration}
          onChange={(event) => setDuration(event.target.value)}
          placeholder="เว้นว่างได้"
        />
      </Field>
      <Field label="บันทึกเพิ่มเติม">
        <textarea
          rows={4}
          maxLength={10000}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="วันนี้ทำอะไร รู้สึกอย่างไร หรืออยากจำอะไรไว้"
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
        onDelete={existing ? () => onDelete('workout', existing.id) : undefined}
      />
    </FormPages>
  )
}

function MealForm({ target, data, today, onClose, onSave, onDelete }: HealthFormProps) {
  const photoInput = useRef<HTMLInputElement>(null)
  const existing = data.meals.find((meal) => meal.id === target.id)
  const [title, setTitle] = useState(existing?.title || target.title || ''),
    [date, setDate] = useState(existing?.date || target.date || today),
    [mealType, setMealType] = useState<Meal['mealType']>(
      existing?.mealType || target.mealType || 'lunch',
    )
  const [time, setTime] = useState(existing?.time || '')
  const [calories, setCalories] = useState(
      existing?.calories === null || existing?.calories === undefined
        ? ''
        : String(existing.calories),
    ),
    [notes, setNotes] = useState(existing?.notes || '')
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null),
    [photoRemoved, setPhotoRemoved] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const mounted = useRef(true)
  const preview = photo?.url || ''
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  useEffect(() => {
    return () => {
      if (photo) URL.revokeObjectURL(photo.url)
    }
  }, [photo])
  async function choose(file?: File) {
    if (!file) return
    setBusy(true)
    setError('')
    try {
      const blob = await preparePhoto(file)
      if (!mounted.current) return
      setPhoto({ blob, url: URL.createObjectURL(blob) })
      setPhotoRemoved(false)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'เปิดรูปไม่สำเร็จ')
    } finally {
      setBusy(false)
    }
  }
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    const scope = photoScope()
    try {
      const photoId = photo ? uid() : photoRemoved ? '' : existing?.photoId || ''
      const parsed = mealSchema.safeParse({
        id: existing?.id || uid(),
        date,
        title,
        mealType,
        time,
        calories: calories.trim() === '' ? null : Number(calories),
        notes,
        photoId,
        createdAt: existing?.createdAt || new Date().toISOString(),
      })
      if (!parsed.success) throw new Error('ตรวจสอบชื่ออาหาร วันที่ และแคลอรีอีกครั้ง')
      if (photo) await putPhoto(photoId, photo.blob)
      if (!mounted.current || scope !== photoScope()) return
      onSave('meal', parsed.data)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'เก็บบันทึกไม่สำเร็จ')
    } finally {
      setBusy(false)
    }
  }
  return (
    <FormPages onSubmit={(event) => void submit(event)}>
      <Field label="ชื่ออาหาร">
        <input
          autoFocus
          required
          maxLength={200}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="วันนี้กินอะไร"
        />
      </Field>
      <div className="field-grid">
        <Field label="วันที่รับประทาน">
          <input
            type="date"
            required
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </Field>
        <Field label="มื้ออาหาร">
          <select
            value={mealType}
            onChange={(event) => setMealType(event.target.value as Meal['mealType'])}
          >
            {Object.entries(mealLabels).map(([value, label]) => (
              <option value={value} key={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="เวลาที่รับประทาน" hint="ใส่เพื่อวางมื้ออาหารบนหน้าปัด 24 ชั่วโมง · เว้นว่างได้">
        <TimeInput value={time} onChange={(event) => setTime(event.target.value)} />
      </Field>
      <Field label="แคลอรี (kcal)" hint="เว้นว่างได้ หากยังไม่ทราบ ตัวเลขนี้กรอกเอง ไม่วิเคราะห์จากรูป">
        <input
          type="number"
          min={0}
          max={20000}
          step={1}
          value={calories}
          onChange={(event) => setCalories(event.target.value)}
          placeholder="เช่น 450"
        />
      </Field>
      <div className="photo-upload">
        {preview ? (
          <img src={preview} alt="ตัวอย่างรูปอาหารก่อนบันทึก" />
        ) : existing?.photoId && !photoRemoved ? (
          <StoredPhoto id={existing.photoId} alt={`อาหาร ${existing.title}`} />
        ) : (
          <div className="photo-upload-empty">
            <Camera size={27} />
            <span>แนบรูปของคุณ หรือใช้ภาพอาหารประกอบอัตโนมัติ</span>
          </div>
        )}
        <div className="button-row">
          <Button disabled={busy} onClick={() => photoInput.current?.click()}>
            <Camera size={17} />
            {busy ? 'กำลังเตรียมรูป…' : 'เลือกรูปอาหาร'}
          </Button>
          <input
            ref={photoInput}
            className="sr-only"
            tabIndex={-1}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            aria-label="เลือกรูปอาหาร"
            disabled={busy}
            onChange={(event) => {
              void choose(event.target.files?.[0])
              event.target.value = ''
            }}
          />
          {(photo || (existing?.photoId && !photoRemoved)) && (
            <Button
              variant="quiet"
              disabled={busy}
              onClick={() => {
                setPhoto(null)
                setPhotoRemoved(true)
              }}
            >
              เอารูปออก
            </Button>
          )}
        </div>
      </div>
      <Field label="รายละเอียดอาหาร">
        <textarea
          rows={3}
          maxLength={10000}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="ปริมาณ ส่วนประกอบ หรือร้านที่ชอบ"
        />
      </Field>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <fieldset disabled={busy} className="health-save-fieldset">
        <Footer
          isNew={!existing}
          onClose={onClose}
          onDelete={existing ? () => onDelete('meal', existing.id) : undefined}
        />
      </fieldset>
    </FormPages>
  )
}
