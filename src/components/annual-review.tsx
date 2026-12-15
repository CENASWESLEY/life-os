import { useEffect, useState } from 'react'
import { BookOpen, CheckCheck, Plus, Save, Trash2 } from 'lucide-react'
import { annualReviewSchema, uid } from '../lib/model'
import type { AnnualReview } from '../lib/model'
import { annualProgress, newAnnualReview } from '../lib/annual-review'
import { readAnnualDraft, removeAnnualDraft, writeAnnualDraft } from '../lib/annual-review-drafts'
import { Button } from './ui'
import '../annual-review.css'

/** Edit one year's reflection and intentions with recoverable drafts and explicit stale-revision handling. */
export function AnnualReviewEditor({
  year,
  entry,
  onSave,
}: {
  year: number
  entry?: AnnualReview
  onSave: (entry: AnnualReview, expectedUpdatedAt: string) => boolean
}) {
  const [recovered] = useState(() => readAnnualDraft(year))
  const [draftForm, setForm] = useState(() => recovered?.entry || entry || newAnnualReview(year))
  const [baseUpdatedAt, setBaseUpdatedAt] = useState(
    recovered?.baseUpdatedAt ?? entry?.updatedAt ?? '',
  )
  const [dirty, setDirty] = useState(!!recovered)
  const [draftStored, setDraftStored] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [newGoal, setNewGoal] = useState('')
  const form = !dirty && entry ? entry : draftForm
  const changedElsewhere = dirty && (entry?.updatedAt || '') !== baseUpdatedAt
  const progress = annualProgress(form)
  useEffect(() => {
    if (!dirty) return
    const prevent = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', prevent)
    return () => window.removeEventListener('beforeunload', prevent)
  }, [dirty])
  function change(patch: Partial<AnnualReview>) {
    const next = { ...form, ...patch }
    const expected = dirty ? baseUpdatedAt : entry?.updatedAt || ''
    setForm(next)
    setBaseUpdatedAt(expected)
    setDirty(true)
    setSaved(false)
    setError('')
    setDraftStored(writeAnnualDraft(year, { entry: next, baseUpdatedAt: expected }))
  }
  function addGoal() {
    if (!newGoal.trim() || form.goals.length >= 200) return
    change({ goals: [...form.goals, { id: uid(), title: newGoal.trim(), done: false }] })
    setNewGoal('')
  }
  function reload() {
    removeAnnualDraft(year)
    setForm(entry || newAnnualReview(year))
    setBaseUpdatedAt(entry?.updatedAt || '')
    setDirty(false)
    setSaved(false)
    setError('')
    setNewGoal('')
  }
  function save(event: React.FormEvent) {
    event.preventDefault()
    const parsed = annualReviewSchema.safeParse({
      ...form,
      goals: form.goals.map((goal) => ({ ...goal, title: goal.title.trim() })),
      updatedAt: new Date(
        Math.max(Date.now(), Date.parse(baseUpdatedAt || form.updatedAt) + 1),
      ).toISOString(),
    })
    if (!parsed.success) {
      setError('เขียนรีวิวหรือเพิ่มเป้าหมายอย่างน้อยหนึ่งข้อ และกรอกชื่อเป้าหมายให้ครบ')
      return
    }
    if (!onSave(parsed.data, baseUpdatedAt)) {
      setError('ยังบันทึกไม่ได้ ฉบับร่างยังอยู่ กรุณาตรวจสถานะข้อมูลหรือเปิดฉบับล่าสุด')
      return
    }
    removeAnnualDraft(year)
    setForm(parsed.data)
    setBaseUpdatedAt(parsed.data.updatedAt)
    setDirty(false)
    setSaved(true)
    setError('')
  }
  return (
    <section className="annual-review-panel" aria-label={`รีวิวและเป้าหมายปี ${year}`}>
      <header className="annual-review-heading">
        <div>
          <BookOpen size={22} />
          <span>YEAR IN REVIEW</span>
          <h2>เรื่องราวของปี {year}</h2>
          <p>มองกลับไปอย่างเข้าใจ แล้วเลือกสิ่งที่อยากทำให้ปีนี้</p>
        </div>
        <strong className="annual-year-mark" aria-hidden="true">
          {String(year).slice(-2)}
        </strong>
      </header>
      <form className="annual-review-form" onSubmit={save}>
        {(changedElsewhere || (recovered && dirty)) && (
          <div className="diary-draft-notice">
            <p>
              {changedElsewhere
                ? 'มีฉบับใหม่จากอีกหน้าต่างหรืออุปกรณ์ ฉบับร่างของคุณยังอยู่ คัดลอกข้อความก่อนเปิดฉบับล่าสุด'
                : 'เปิดฉบับร่างของปีนี้ให้แล้ว'}
            </p>
            <Button onClick={reload}>{changedElsewhere ? 'เปิดรีวิวฉบับล่าสุด' : 'ทิ้งฉบับร่างปีนี้'}</Button>
          </div>
        )}
        <div className="annual-review-content">
          <div className="annual-reflection">
            <label>
              ปีนี้เป็นอย่างไรบ้าง
              <textarea
                aria-label="รีวิวปีนี้"
                value={form.reflection}
                onChange={(event) => change({ reflection: event.target.value })}
                maxLength={100000}
                rows={7}
                placeholder="เรื่องที่เกิดขึ้น ความรู้สึก และสิ่งที่อยากเล่าให้ตัวเองในอนาคต…"
              />
            </label>
            <label>
              เรื่องที่ภูมิใจ
              <textarea
                aria-label="เรื่องที่ภูมิใจในปีนี้"
                value={form.wins}
                onChange={(event) => change({ wins: event.target.value })}
                maxLength={10000}
                rows={3}
                placeholder="ความสำเร็จเล็กหรือใหญ่ที่อยากจำไว้"
              />
            </label>
            <label>
              บทเรียนที่อยากเก็บไว้
              <textarea
                aria-label="บทเรียนของปีนี้"
                value={form.lessons}
                onChange={(event) => change({ lessons: event.target.value })}
                maxLength={10000}
                rows={3}
                placeholder="อะไรที่ได้เรียนรู้ และอยากทำให้ดีขึ้น"
              />
            </label>
          </div>
          <section className="annual-intentions" aria-label="เป้าหมายรายปี">
            <div className="annual-goal-heading">
              <CheckCheck size={20} />
              <h3>สิ่งที่อยากทำในปี {year}</h3>
              <strong>{progress.percent}%</strong>
            </div>
            <progress
              aria-label="ความคืบหน้าเป้าหมายรายปี"
              value={progress.done}
              max={progress.total || 1}
            />
            <p className="annual-progress-label">
              {progress.done} / {progress.total} ข้อสำเร็จ · ติ๊กเมื่อทำได้จริง
            </p>
            <div className="annual-goal-compose">
              <input
                aria-label="สิ่งที่อยากทำในปีนี้"
                value={newGoal}
                maxLength={200}
                placeholder="เพิ่มสิ่งที่อยากทำ…"
                onChange={(event) => setNewGoal(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    addGoal()
                  }
                }}
              />
              <Button
                aria-label="เพิ่มเป้าหมายรายปี"
                disabled={!newGoal.trim() || form.goals.length >= 200}
                onClick={addGoal}
              >
                <Plus size={18} />
              </Button>
            </div>
            {!form.goals.length && <p className="annual-empty">เริ่มจากสิ่งเล็ก ๆ ที่มีความหมายกับคุณ</p>}
            <ul className="annual-goal-list">
              {form.goals.map((goal, index) => (
                <li key={goal.id} data-done={goal.done}>
                  <input
                    type="checkbox"
                    aria-label={`ทำ ${goal.title || `เป้าหมาย ${index + 1}`} สำเร็จ`}
                    checked={goal.done}
                    onChange={(event) =>
                      change({
                        goals: form.goals.map((item) =>
                          item.id === goal.id ? { ...item, done: event.target.checked } : item,
                        ),
                      })
                    }
                  />
                  <input
                    aria-label={`ชื่อเป้าหมายรายปี ${index + 1}`}
                    value={goal.title}
                    maxLength={200}
                    onChange={(event) =>
                      change({
                        goals: form.goals.map((item) =>
                          item.id === goal.id ? { ...item, title: event.target.value } : item,
                        ),
                      })
                    }
                  />
                  <Button
                    variant="quiet"
                    aria-label={`ลบเป้าหมายรายปี ${index + 1}`}
                    onClick={() =>
                      change({ goals: form.goals.filter((item) => item.id !== goal.id) })
                    }
                  >
                    <Trash2 size={16} />
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <footer className="annual-review-footer">
          <span role="status">
            {dirty
              ? draftStored
                ? 'เก็บฉบับร่างในเครื่องแล้ว · ยังไม่บันทึก'
                : 'ฉบับร่างในหน้านี้ · กดบันทึกก่อนปิด'
              : saved
                ? 'บันทึกรีวิวรายปีแล้ว'
                : entry
                  ? 'เปิดฉบับที่บันทึกไว้'
                  : 'เริ่มเขียนบทของปีนี้'}
          </span>
          <Button type="submit" variant="primary" disabled={!dirty || changedElsewhere}>
            <Save size={17} />
            บันทึกรีวิวและเป้าหมาย
          </Button>
        </footer>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </section>
  )
}
