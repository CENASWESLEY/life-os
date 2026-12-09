import { dataSchema, emptyData } from './model'
import type { LifeData } from './model'

export const STORAGE_KEY = 'life-os:data:v1'
export type LoadedData = { data: LifeData; error: string; recovery: string | null }

/** Load validated local data without overwriting unreadable source text.
 * @returns The usable dataset, a user-visible error, and the original recoverable JSON when available. */
export function loadData(): LoadedData {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { data: emptyData(), error: '', recovery: null }
    return { data: dataSchema.parse(JSON.parse(raw)), error: '', recovery: null }
  } catch {
    return {
      data: emptyData(),
      error: raw
        ? 'อ่านข้อมูลเดิมไม่ได้ ข้อมูลต้นฉบับยังอยู่ กรุณาดาวน์โหลดสำเนาในหน้าตั้งค่าก่อนเริ่มใหม่'
        : 'เบราว์เซอร์ไม่อนุญาตให้บันทึกข้อมูล การเปลี่ยนแปลงจะอยู่ในหน้านี้จนกว่าจะปิด กรุณาส่งออกข้อมูลไว้',
      recovery: raw,
    }
  }
}

/** Write a complete local snapshot.
 * @throws When browser storage is blocked or its quota is exhausted. */
export function saveData(data: LifeData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

/** Parse and validate a text-only backup against the current backward-compatible schema. */
export function parseBackup(text: string): LifeData {
  return dataSchema.parse(JSON.parse(text))
}

/** Download a UTF-8 file and release its temporary object URL after the browser starts reading it. */
export function downloadFile(name: string, text: string, type = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
