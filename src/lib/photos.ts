import { z } from 'zod'
import { dataSchema } from './model'
import type { LifeData } from './model'
import { preferencePhotoIds } from './appearance'

type PhotoContext = {
  scope: string
  persistent: boolean
  download?: (id: string) => Promise<Blob | null>
}
let context: PhotoContext = { scope: 'local', persistent: true }
const databases = new Map<string, Promise<IDBDatabase>>()
const memoryPhotos = new Map<string, Map<string, Blob>>()
/** Return the namespace separating local data and each connected Cloud identity. */
export const photoScope = () => context.scope
/** Whether the current device permits photo/draft persistence instead of memory-only storage. */
export const persistentPhotos = () => context.persistent
/** Collect unique uploaded-photo IDs referenced by meals, profile and custom backgrounds. */
export function photoIds(data: LifeData): string[] {
  return [
    ...new Set(
      [...preferencePhotoIds(data.preferences), ...data.meals.map((meal) => meal.photoId)].filter(
        Boolean,
      ),
    ),
  ]
}
/** Switch the active photo namespace and notify consumers to discard previous-scope views. */
export function setPhotoContext(next: PhotoContext = { scope: 'local', persistent: true }) {
  context = next
  window.dispatchEvent(new Event('life-os-photo-scope'))
}
function openDB(scope = context.scope): Promise<IDBDatabase> {
  if (!databases.has(scope)) {
    const database = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(
        scope === 'local' ? 'life-os-photos' : `life-os-photos:${scope}`,
        1,
      )
      request.onupgradeneeded = () => request.result.createObjectStore('photos')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => {
        databases.delete(scope)
        reject(new Error('เปิดที่เก็บรูปไม่ได้'))
      }
      request.onblocked = () => {
        databases.delete(scope)
        reject(new Error('กรุณาปิด Life OS ในอีกหน้าต่างแล้วลองใหม่'))
      }
    })
    databases.set(scope, database)
  }
  return databases.get(scope)!
}
/** Store a photo in the current persistent namespace or the session-only memory cache. */
export async function putPhoto(id: string, blob: Blob): Promise<void> {
  await writePhotos(context, [{ id, blob }])
}
async function writePhotos(
  target: PhotoContext,
  records: { id: string; blob: Blob }[],
): Promise<void> {
  if (!target.persistent) {
    if (!memoryPhotos.has(target.scope)) memoryPhotos.set(target.scope, new Map())
    for (const { id, blob } of records) memoryPhotos.get(target.scope)!.set(id, blob)
    return
  }
  const db = await openDB(target.scope)
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('photos', 'readwrite')
    for (const { id, blob } of records) transaction.objectStore('photos').put(blob, id)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(new Error('พื้นที่เก็บรูปไม่เพียงพอ หรือเบราว์เซอร์ไม่อนุญาต'))
    transaction.onabort = () => reject(new Error('เก็บรูปไม่สำเร็จ กรุณาลองใหม่'))
  })
}
/** Read a scoped photo, downloading a missing Cloud object through authenticated access when configured. */
export async function getPhoto(id: string): Promise<Blob | null> {
  const target = context
  const local = target.persistent
    ? await readStoredPhoto(id, target.scope)
    : memoryPhotos.get(target.scope)?.get(id) || null
  if (local || !target.download) return local
  const remote = await target.download(id)
  if (remote) await writePhotos(target, [{ id, blob: remote }])
  return remote
}
/** Read only the active local cache; never issue a Cloud download. */
export async function getLocalPhoto(id: string): Promise<Blob | null> {
  return readStoredPhoto(id, 'local')
}
async function readStoredPhoto(id: string, scope: string): Promise<Blob | null> {
  const db = await openDB(scope)
  return new Promise((resolve, reject) => {
    const request = db.transaction('photos').objectStore('photos').get(id)
    request.onsuccess = () => resolve(request.result instanceof Blob ? request.result : null)
    request.onerror = () => reject(new Error('อ่านรูปไม่ได้'))
  })
}
/** Remove photos in the active namespace except IDs explicitly retained for preferences. */
export async function clearPhotos(keep: string[] = []): Promise<void> {
  if (!context.persistent) {
    const records = memoryPhotos.get(context.scope)
    if (records) for (const id of records.keys()) if (!keep.includes(id)) records.delete(id)
    return
  }
  const db = await openDB()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('photos', 'readwrite')
    const store = tx.objectStore('photos')
    const request = store.getAllKeys()
    request.onsuccess = () => {
      for (const id of request.result) if (!keep.includes(String(id))) store.delete(id)
    }
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(new Error('ล้างรูปไม่สำเร็จ'))
    tx.onabort = () => reject(new Error('ล้างรูปไม่สำเร็จ'))
  })
}
/** Validate and compress an uploaded image before storing it.
 * @throws For unsupported formats, oversized files or image decoding failures. */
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
/** Serialize validated data together with every referenced uploaded photo.
 * @param loadPhoto Read from the matching namespace; use getLocalPhoto for a preserved local dataset while Cloud is active.
 * @throws If a required photograph cannot be read; incomplete backups are not silently produced. */
export async function makeBackup(
  data: LifeData,
  loadPhoto: (id: string) => Promise<Blob | null> = getPhoto,
): Promise<string> {
  const ids = photoIds(data)
  const photos = await Promise.all(
    ids.map(async (id) => {
      const blob = await loadPhoto(id)
      if (!blob) throw new Error('มีรูปที่หาไม่พบ กรุณาตรวจรูปโปรไฟล์ พื้นหลัง และอาหารก่อนส่งออก')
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
/** Validate a JSON backup, including photo payloads and all referenced photo IDs.
 * @throws For invalid data or missing uploaded photographs; the import UI enforces its file-size limit. */
export function readBackup(text: string): Backup {
  const raw = JSON.parse(text),
    data = dataSchema.parse(raw)
  const photos = z
    .array(photoSchema)
    .max(20000)
    .parse(raw.photos || [])
  const ids = new Set(photos.map((photo) => photo.id))
  if (ids.size !== photos.length || photoIds(data).some((id) => !ids.has(id)))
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
/** Restore validated backup photographs into the active photo namespace. */
export async function restorePhotos(backup: Backup): Promise<void> {
  if (!backup.photos.length) return
  const target = context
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
  await writePhotos(target, records)
}
