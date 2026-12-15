import type { AnnualReview, JournalEntry } from './model'
import { formatDate } from './dates'
import { moods } from './journal'
import { annualProgress } from './annual-review'

function escapeHTML(value: string) {
  return value.replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!,
  )
}
function annualArticle(review: AnnualReview) {
  const progress = annualProgress(review)
  return `<article id="${review.id}"><small>YEAR IN REVIEW</small><h2>ทบทวนปี ${review.year}</h2>
    <h3>ปีนี้เป็นอย่างไรบ้าง</h3><p>${escapeHTML(review.reflection)}</p>
    ${review.wins ? `<h3>เรื่องที่ภูมิใจ</h3><p>${escapeHTML(review.wins)}</p>` : ''}
    ${review.lessons ? `<h3>บทเรียนที่อยากเก็บไว้</h3><p>${escapeHTML(review.lessons)}</p>` : ''}
    <h3>สิ่งที่อยากทำในปี ${review.year}</h3><small>${progress.done} / ${progress.total} ข้อสำเร็จ · ${progress.percent}%</small>
    <ul>${review.goals.map((goal) => `<li>${goal.done ? '☑' : '☐'} ${escapeHTML(goal.title)}</li>`).join('')}</ul></article>`
}

/** Build a standalone Thai journal book with escaped user text, contents links and print styles.
 * @param pages Validated daily entries in the intended reading order.
 * @param annualReview Optional saved reflection/checklist for the selected year's book. */
export function journalBookHTML(
  name: string,
  period: string,
  pages: JournalEntry[],
  annualReview?: AnnualReview,
) {
  return `<!doctype html><html lang="th"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHTML(period)} · สมุดบันทึก</title><style>body{background:#f5f2eb;color:#292824;font-family:system-ui,sans-serif;line-height:1.9;max-width:72ch;margin:40px auto;padding:24px}h1,h2{font-weight:500;line-height:1.5}header,article{padding:40px;background:#fcfbf8;margin-bottom:24px;border-radius:16px}p,li{white-space:pre-wrap;overflow-wrap:anywhere}time,small{color:#625f58}blockquote{margin:24px 0;padding:20px;background:#ece7de}a{color:inherit}@media print{body{background:white;margin:0;padding:0}header,article{break-after:page;background:white;padding:0;border-radius:0}nav{display:none}}</style></head><body>
    <header><h1>สมุดบันทึก · ${escapeHTML(period)}</h1><p>${escapeHTML(name)}</p><small>${pages.length} วันที่เก็บไว้ · สรุปจากบันทึกจริง</small>
    <nav><h2>สารบัญ</h2>${annualReview ? `<p><a href="#${annualReview.id}">ทบทวนปี ${annualReview.year} และเป้าหมาย</a></p>` : ''}
    ${pages.map((page) => `<p><a href="#${page.id}">${escapeHTML(formatDate(page.date))} · ${escapeHTML(page.title || 'วันหนึ่งในชีวิต')}</a></p>`).join('')}</nav></header>
    ${annualReview ? annualArticle(annualReview) : ''}
    ${pages.map((page) => `<article id="${page.id}"><time>${escapeHTML(formatDate(page.date, { day: 'numeric', month: 'long', year: 'numeric' }))}</time><h2>${escapeHTML(page.title || 'วันหนึ่งในชีวิต')}</h2>${page.mood ? `<small>อารมณ์: ${escapeHTML(moods.find((mood) => mood.id === page.mood)?.label || '')}</small>` : ''}${page.highlight ? `<blockquote><small>เรื่องสำคัญของวัน</small><p>${escapeHTML(page.highlight)}</p></blockquote>` : ''}<p>${escapeHTML(page.body)}</p></article>`).join('')}</body></html>`
}
