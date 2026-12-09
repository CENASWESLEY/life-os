import type { JournalEntry } from './model'
import { formatDate } from './dates'
import { moods } from './journal'

function escapeHTML(value: string) {
  return value.replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!,
  )
}
/** Build a standalone Thai HTML journal book with escaped user text, contents links and print styles.
 * @param pages Validated journal entries in the intended reading order. */
export function journalBookHTML(name: string, period: string, pages: JournalEntry[]) {
  return `<!doctype html><html lang="th"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHTML(period)} · สมุดบันทึก</title><style>body{background:#f5f2eb;color:#292824;font-family:system-ui,sans-serif;line-height:1.9;max-width:72ch;margin:40px auto;padding:24px}h1,h2{font-weight:500;line-height:1.5}header,article{padding:40px;background:#fcfbf8;margin-bottom:24px;border-radius:16px}p{white-space:pre-wrap;overflow-wrap:anywhere}time,small{color:#625f58}blockquote{margin:24px 0;padding:20px;background:#ece7de}a{color:inherit}@media print{body{background:white;margin:0;padding:0}header,article{break-after:page;background:white;padding:0;border-radius:0}nav{display:none}}</style></head><body><header><h1>สมุดบันทึก · ${escapeHTML(period)}</h1><p>${escapeHTML(name)}</p><small>${pages.length} วันที่เก็บไว้ · สรุปจากบันทึกจริง</small><nav><h2>สารบัญ</h2>${pages.map((page) => `<p><a href="#${page.id}">${escapeHTML(formatDate(page.date))} · ${escapeHTML(page.title || 'วันหนึ่งในชีวิต')}</a></p>`).join('')}</nav></header>${pages.map((page) => `<article id="${page.id}"><time>${escapeHTML(formatDate(page.date, { day: 'numeric', month: 'long', year: 'numeric' }))}</time><h2>${escapeHTML(page.title || 'วันหนึ่งในชีวิต')}</h2>${page.mood ? `<small>อารมณ์: ${escapeHTML(moods.find((mood) => mood.id === page.mood)?.label || '')}</small>` : ''}${page.highlight ? `<blockquote><small>เรื่องสำคัญของวัน</small><p>${escapeHTML(page.highlight)}</p></blockquote>` : ''}<p>${escapeHTML(page.body)}</p></article>`).join('')}</body></html>`
}
