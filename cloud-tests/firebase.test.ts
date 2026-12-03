import { ownerRules } from './owner-rules'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from '@firebase/rules-unit-testing'
import type { RulesTestEnvironment } from '@firebase/rules-unit-testing'
import {
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  collection,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore'
import { ref, uploadBytes, getBytes } from 'firebase/storage'
import { createBackend } from '../src/lib/cloud/firebase-client'
import { CLOUD_WORKSPACE_ID } from '../src/lib/cloud/config'
import { recordKey } from '../src/lib/cloud/records'
import type { Pending } from '../src/lib/cloud/records'

const space = CLOUD_WORKSPACE_ID
const projectId = 'demo-life-os',
  owner = 'life-os-owner'
let environment: RulesTestEnvironment
beforeAll(async () => {
  environment = await initializeTestEnvironment({
    projectId,
    firestore: {
      host: '127.0.0.1',
      port: 8080,
      rules: ownerRules('firestore.rules'),
    },
    storage: {
      host: '127.0.0.1',
      port: 9199,
      rules: ownerRules('storage.rules'),
    },
  })
})
beforeEach(async () => {
  await environment.clearFirestore()
  await environment.clearStorage()
})
afterAll(async () => {
  await environment?.cleanup()
})
const operation = (
  value: Record<string, unknown> | null,
  base: Record<string, unknown> | null = null,
): Pending => ({
  operationId: crypto.randomUUID(),
  key: recordKey('notes', 'note-1'),
  kind: 'notes',
  id: 'note-1',
  base,
  value,
  queuedAt: Date.now(),
})
function backend(uid = owner) {
  const context = environment.authenticatedContext(uid)
  return createBackend(context.firestore(), context.storage(), space)
}

describe('Firebase owner-only rules and real transactions', () => {
  it('denies signed-out and other-account reads/writes, including collection listing', async () => {
    const body = {
      kind: 'notes',
      id: 'note-1',
      value: { id: 'note-1', title: 'ส่วนตัว' },
      revision: 1,
      updatedAt: serverTimestamp(),
    }
    const own = environment.authenticatedContext(owner).firestore()
    await assertSucceeds(setDoc(doc(own, `users/${space}/records/notes.note-1`), body))
    await assertFails(setDoc(doc(own, 'users/another-workspace/records/notes.note-1'), body))
    for (const context of [
      environment.unauthenticatedContext(),
      environment.authenticatedContext('someone-else'),
    ]) {
      await assertFails(getDocs(collection(context.firestore(), `users/${space}/records`)))
      await assertFails(
        setDoc(doc(context.firestore(), `users/${space}/records/notes.note-2`), body),
      )
      await assertFails(
        setDoc(doc(context.firestore(), 'users/someone-else/records/notes.note-1'), body),
      )
    }
  })
  it('streams changes to another client and automatically merges independent field edits', async () => {
    const a = backend(),
      b = backend('life-os-device-b')
    const base = { id: 'note-1', title: 'เดิม', body: 'เดิม' }
    await a.commit([operation(base)])
    let received = ''
    const stop = b.subscribe(
      (records) => {
        received = String(records.get(recordKey('notes', 'note-1'))?.value?.title || '')
      },
      (error) => {
        throw error
      },
    )
    try {
      await a.commit([operation({ ...base, title: 'มือถือ' }, base)])
      await expect.poll(() => received).toBe('มือถือ')
      const result = await b.commit([operation({ ...base, body: 'คอม' }, base)])
      expect(result[0].conflict).toBe(false)
      expect(result[0].record?.value).toEqual({ ...base, title: 'มือถือ', body: 'คอม' })
    } finally {
      stop()
    }
  })
  it('reports colliding edits and deletion races without overwriting the server', async () => {
    const a = backend(),
      b = backend(),
      base = { id: 'note-1', title: 'เดิม' }
    await a.commit([operation(base)])
    await a.commit([operation({ ...base, title: 'มือถือ' }, base)])
    const conflict = await b.commit([operation({ ...base, title: 'คอม' }, base)])
    expect(conflict[0].conflict).toBe(true)
    expect(conflict[0].record?.value?.title).toBe('มือถือ')
    await a.commit([operation(null, { ...base, title: 'มือถือ' })])
    const deleted = await b.commit([operation({ ...base, title: 'แก้ขณะออฟไลน์' }, base)])
    expect(deleted[0].conflict).toBe(true)
    expect(deleted[0].record?.value).toBeNull()
  })
  it('rejects forged revisions and hard deletes', async () => {
    const db = environment.authenticatedContext(owner).firestore()
    const target = doc(db, `users/${space}/records/notes.note-1`)
    const body = {
      kind: 'notes',
      id: 'note-1',
      value: null,
      revision: 1,
      updatedAt: serverTimestamp(),
    }
    await assertSucceeds(setDoc(target, body))
    await assertFails(setDoc(target, { ...body, revision: 99 }))
    await assertFails(deleteDoc(target))
    expect((await getDoc(target)).data()?.revision).toBe(1)
  })
  it('keeps photos private, checks image uploads and prevents overwriting an image ID', async () => {
    const own = environment.authenticatedContext(owner).storage()
    const image = ref(own, `users/${space}/photos/photo-1`)
    const bytes = new Uint8Array([137, 80, 78, 71])
    await assertSucceeds(uploadBytes(image, bytes, { contentType: 'image/png' }))
    expect((await assertSucceeds(getBytes(image))).byteLength).toBe(4)
    await assertFails(uploadBytes(image, bytes, { contentType: 'image/png' }))
    await assertFails(
      uploadBytes(ref(own, `users/${space}/photos/not-image`), bytes, { contentType: 'text/html' }),
    )
    for (const context of [
      environment.unauthenticatedContext(),
      environment.authenticatedContext('someone-else'),
    ]) {
      await assertFails(getBytes(ref(context.storage(), `users/${space}/photos/photo-1`)))
    }
  })
})
