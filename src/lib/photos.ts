import { z } from 'zod'
import { dataSchema } from './model'
import type { LifeData } from './model'

let database: Promise<IDBDatabase> | null = null
function openDB(): Promise<IDBDatabase> {
  if (!database)
    database = new Promise((resolve, reject) => {
      const request = indexedDB.open('life-os-photos', 1)
      request.onupgradeneeded = () => request.result.createObjectStore('photos')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => {
        database = null
        reject(new Error('เปิดที่เก็บรูปไม่ได้'))
      }
      request.onblocked = () => {
        database = null
        reject(new Error('กรุณาปิด Life OS ในอีกหน้าต่างแล้วลองใหม่'))
      }
    })
  return database
}
export async function putPhoto(id: string, blob: Blob): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('photos', 'readwrite')
    transaction.objectStore('photos').put(blob, id)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(new Error('พื้นที่เก็บรูปไม่เพียงพอ หรือเบราว์เซอร์ไม่อนุญาต'))
    transaction.onabort = () => reject(new Error('เก็บรูปไม่สำเร็จ กรุณาลองใหม่'))
  })
}
export async function getPhoto(id: string): Promise<Blob | null> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const request = db.transaction('photos').objectStore('photos').get(id)
    request.onsuccess = () => resolve(request.result instanceof Blob ? request.result : null)
    request.onerror = () => reject(new Error('อ่านรูปไม่ได้'))
  })
}
export async function clearPhotos(): Promise<void> {
  const db = await openDB()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('photos', 'readwrite')
    tx.objectStore('photos').clear()
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(new Error('ล้างรูปไม่สำเร็จ'))
    tx.onabort = () => reject(new Error('ล้างรูปไม่สำเร็จ'))
  })
}
export async function preparePhoto(file: File): Promise<Blob> {
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type))
    throw new Error('เลือกรูป JPG, PNG, WebP หรือ AVIF')
  if (file.size > 15 * 1024 * 1024) throw new Error('กรุณาเลือกรูปขนาดไม่เกิน 15 MB')
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const scale = Math.min(1, 1400 / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(image.naturalWidth * scale)
    canvas.height = Math.round(image.naturalHeight * scale)
    const context = canvas.getContext('2d')
    if (!context) throw new Error('เบราว์เซอร์ไม่รองรับการเตรียมรูป')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('แปลงรูปไม่สำเร็จ'))),
        'image/jpeg',
        0.8,
      ),
    )
  } catch (error) {
    if (error instanceof Error && error.message.includes('เบราว์เซอร์')) throw error
    throw new Error('เปิดรูปไม่ได้ กรุณาเลือกรูปอื่น')
  } finally {
    URL.revokeObjectURL(url)
  }
}
function dataURL(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new Error('อ่านรูปสำหรับสำรองไม่สำเร็จ'))
    reader.readAsDataURL(blob)
  })
}
export async function makeBackup(data: LifeData): Promise<string> {
  const ids = [...new Set(data.meals.map((meal) => meal.photoId).filter(Boolean))]
  const photos = await Promise.all(
    ids.map(async (id) => {
      const blob = await getPhoto(id)
      if (!blob) throw new Error('มีรูปที่หาไม่พบ กรุณาตรวจรูปในบันทึกอาหารก่อนส่งออก')
      return { id, data: await dataURL(blob) }
    }),
  )
  return JSON.stringify({ ...data, photos }, null, 2)
}
const photoSchema = z.object({
  id: z.string().min(1).max(100),
  data: z
    .string()
    .max(5_000_000)
    .regex(/^data:image\/(jpeg|png|webp|avif);base64,[A-Za-z0-9+/=]+$/),
})
export type Backup = { data: LifeData; photos: z.infer<typeof photoSchema>[] }
export function readBackup(text: string): Backup {
  const raw = JSON.parse(text),
    data = dataSchema.parse(raw)
  const photos = z
    .array(photoSchema)
    .max(20000)
    .parse(raw.photos || [])
  const ids = new Set(photos.map((photo) => photo.id))
  if (
    ids.size !== photos.length ||
    data.meals.some((meal) => meal.photoId && !ids.has(meal.photoId))
  )
    throw new Error('ไฟล์สำรองมีรูปไม่ครบ')
  for (const photo of photos) {
    try {
      atob(photo.data.split(',')[1])
    } catch {
      throw new Error('รูปในไฟล์สำรองไม่ถูกต้อง')
    }
  }
  return { data, photos }
}
export async function restorePhotos(backup: Backup): Promise<void> {
  if (!backup.photos.length) return
  const records: { id: string; blob: Blob }[] = []
  for (const photo of backup.photos) {
    const [header, content] = photo.data.split(','),
      binary = atob(content)
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))
    const blob = new Blob([bytes], { type: header.slice(5, header.indexOf(';')) })
    const bitmap = await createImageBitmap(blob)
    bitmap.close()
    records.push({ id: photo.id, blob })
  }
  const db = await openDB()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('photos', 'readwrite')
    for (const record of records) tx.objectStore('photos').put(record.blob, record.id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(new Error('นำเข้ารูปไม่สำเร็จ'))
    tx.onabort = () => reject(new Error('นำเข้ารูปไม่สำเร็จ'))
  })
}
