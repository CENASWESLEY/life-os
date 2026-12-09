import { initializeApp } from 'firebase/app'
import {
  browserLocalPersistence,
  browserSessionPersistence,
  connectAuthEmulator,
  getAuth,
  onAuthStateChanged,
  setPersistence,
  signInAnonymously,
  signOut,
} from 'firebase/auth'
import {
  collection,
  connectFirestoreEmulator,
  doc,
  getFirestore,
  onSnapshot,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore'
import {
  connectStorageEmulator,
  getBlob,
  getMetadata,
  getStorage,
  ref,
  uploadBytes,
} from 'firebase/storage'
import { CLOUD_WORKSPACE_ID, firebaseConfiguration } from './config'
import { equal, mergeValue, recordSchema } from './records'
import type { CloudRecord, Pending, Records, Value } from './records'
import type { User } from 'firebase/auth'
import type { Firestore } from 'firebase/firestore'
import type { FirebaseStorage } from 'firebase/storage'

export type CommitResult = { operation: Pending; record: CloudRecord | null; conflict: boolean }
export type CloudBackend = {
  subscribe: (
    receive: (records: Records, fromCache: boolean) => void,
    fail: (error: unknown) => void,
  ) => () => void
  commit: (operations: Pending[]) => Promise<CommitResult[]>
  ensurePhoto: (id: string, load: () => Promise<Blob | null>) => Promise<void>
  downloadPhoto: (id: string) => Promise<Blob | null>
}

let runtime: ReturnType<typeof createRuntime> | undefined
function createRuntime() {
  if (!firebaseConfiguration.config) throw new Error('ยังไม่ได้ตั้งค่า Firebase')
  const app = initializeApp(firebaseConfiguration.config, 'life-os-cloud')
  const auth = getAuth(app),
    db = getFirestore(app),
    storage = firebaseConfiguration.config.storageBucket ? getStorage(app) : null
  if (import.meta.env.VITE_FIREBASE_USE_EMULATORS === 'true') {
    if (!import.meta.env.DEV) throw new Error('ใช้ Emulator ได้เฉพาะโหมดพัฒนา')
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(db, '127.0.0.1', 8080)
    if (storage) connectStorageEmulator(storage, '127.0.0.1', 9199)
  }
  return { auth, db, storage }
}
/** Return the lazily initialized Firebase runtime for the current build configuration. */
export function getRuntime() {
  return (runtime ||= createRuntime())
}
/** Subscribe to anonymous account changes and return the Firebase unsubscribe callback. */
export function watchAccount(receive: (user: User | null) => void, fail: (error: Error) => void) {
  return onAuthStateChanged(getRuntime().auth, receive, fail)
}
/** Select trusted-device persistence or session-only anonymous authentication. */
export async function configureAuthPersistence(trusted: boolean) {
  const { auth } = getRuntime()
  await setPersistence(auth, trusted ? browserLocalPersistence : browserSessionPersistence)
}
/** Connect an anonymous device identity; database rules still require explicit UID approval. */
export async function connectDevice(trusted: boolean) {
  const { auth } = getRuntime()
  await configureAuthPersistence(trusted)
  return auth.currentUser || (await signInAnonymously(auth)).user
}
/** Sign out the current device without deleting remotely stored records. */
export async function forgetDevice() {
  await signOut(getRuntime().auth)
}
/** Create the Cloud backend adapter for the active configured workspace. */
export function backendFor(): CloudBackend {
  const { db, storage } = getRuntime()
  return createBackend(db, storage, CLOUD_WORKSPACE_ID)
}
/** Adapt authenticated Firestore and Storage operations to the sync engine backend contract. */
export function createBackend(
  db: Firestore,
  storage: FirebaseStorage | null,
  uid: string,
): CloudBackend {
  const records = collection(db, 'users', uid, 'records')
  const path = (id: string) => {
    if (!storage)
      throw new Error('ยังไม่ได้ตั้งค่า Storage สำหรับซิงก์รูปอาหาร กรุณาเปิด Storage และเพิ่มค่า storageBucket')
    return ref(storage, `users/${uid}/photos/${encodeURIComponent(id)}`)
  }
  return {
    subscribe(receive, fail) {
      return onSnapshot(
        records,
        { includeMetadataChanges: true },
        (snapshot) => {
          try {
            const result: Records = new Map()
            for (const record of snapshot.docs)
              result.set(record.id, recordSchema.parse(record.data()))
            receive(result, snapshot.metadata.fromCache)
          } catch (error) {
            fail(error)
          }
        },
        fail,
      )
    },
    commit(operations) {
      return runTransaction(db, async (transaction) => {
        const refs = operations.map((operation) => doc(records, operation.key))
        const snapshots = await Promise.all(refs.map((reference) => transaction.get(reference)))
        return operations.map((operation, index) => {
          const remote = snapshots[index].exists()
            ? recordSchema.parse(snapshots[index].data())
            : null
          const merged = mergeValue(operation.base, operation.value, remote?.value ?? null)
          if (merged.conflict) return { operation, record: remote, conflict: true }
          if (equal(merged.value, remote?.value ?? null))
            return { operation, record: remote, conflict: false }
          const record: CloudRecord = {
            kind: operation.kind,
            id: operation.id,
            value: merged.value as Value | null,
            revision: (remote?.revision ?? 0) + 1,
          }
          transaction.set(refs[index], { ...record, updatedAt: serverTimestamp() })
          return { operation, record, conflict: false }
        })
      })
    },
    async ensurePhoto(id, load) {
      try {
        await getMetadata(path(id))
        return
      } catch (error) {
        if ((error as { code?: string }).code !== 'storage/object-not-found') throw error
      }
      const blob = await load()
      if (!blob) throw new Error('หารูปที่รออัปโหลดไม่พบ กรุณานำเข้าไฟล์สำรองที่รวมรูปอีกครั้ง')
      await uploadBytes(path(id), blob, { contentType: blob.type })
    },
    async downloadPhoto(id) {
      try {
        const [blob, metadata] = await Promise.all([
          getBlob(path(id), 5 * 1024 * 1024),
          getMetadata(path(id)),
        ])
        if (!metadata.contentType || !/^image\/(jpeg|png|webp|avif)$/.test(metadata.contentType))
          throw new Error('ชนิดรูปบน Cloud ไม่ถูกต้อง')
        return new Blob([blob], { type: metadata.contentType })
      } catch (error) {
        if ((error as { code?: string }).code === 'storage/object-not-found') return null
        throw error
      }
    },
  }
}
