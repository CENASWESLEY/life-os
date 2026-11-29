import { dataSchema, emptyData } from './model'
import type { LifeData } from './model'

export const STORAGE_KEY = 'life-os:data:v1'
export type LoadedData = { data: LifeData; error: string; recovery: string | null }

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

export function saveData(data: LifeData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

export function parseBackup(text: string): LifeData {
  return dataSchema.parse(JSON.parse(text))
}

export function downloadFile(name: string, text: string, type = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
