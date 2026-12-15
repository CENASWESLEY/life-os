import { useCallback, useEffect, useRef, useState } from 'react'
import type { LifeData } from '../model'
import { emptyData } from '../model'
import { loadData } from '../storage'
import { getLocalPhoto, getPhoto, putPhoto, setPhotoContext } from '../photos'
import { CLOUD_WORKSPACE_ID, firebaseConfiguration } from './config'
import { CloudPersistence, SyncEngine, cloudError } from './engine'
import type { EngineState } from './engine'
import { changes, mergeMissing } from './records'
import { preferencePhotoIds } from '../appearance'
import { prepareCloudMigration } from './migration'
import {
  captureDeviceImages,
  DeviceImageStore,
  withDeviceImages,
  withoutDeviceImages,
} from './device-images'

type Account = { uid: string }
const initial: EngineState = {
  ready: false,
  serverReady: false,
  pending: 0,
  syncing: false,
  error: '',
  conflicts: [],
}
const TRUST_KEY = 'life-os:cloud:trusted-device'
function readTrust() {
  try {
    return localStorage.getItem(TRUST_KEY) === 'true'
  } catch {
    return false
  }
}

/** Own the app-level Cloud subscription, account lifecycle and scoped sync engine.
 * Local data remains separate until the user explicitly migrates or imports it. */
export function useCloudSync(onData: (data: LifeData) => void, onAccountChange: () => void) {
  const configured = !!firebaseConfiguration.config
  const photosEnabled = !!firebaseConfiguration.config?.storageBucket
  const [account, setAccount] = useState<Account | null>(null)
  const [state, setState] = useState<EngineState>(initial)
  const [trusted, setTrusted] = useState(readTrust)
  const [busy, setBusy] = useState(false)
  const [online, setOnline] = useState(navigator.onLine)
  const engine = useRef<SyncEngine | null>(null)
  const deviceImages = useRef<DeviceImageStore | null>(null)
  const sharedSnapshot = useRef<LifeData | null>(null)
  const accountRef = useRef<Account | null>(null)
  const callbacks = useRef({ onData, onAccountChange })
  useEffect(() => {
    callbacks.current = { onData, onAccountChange }
  }, [onData, onAccountChange])
  const setError = useCallback(
    (error: unknown) => setState((current) => ({ ...current, error: cloudError(error) })),
    [],
  )
  const isActive = useCallback(() => accountRef.current !== null, [])
  const publish = useCallback((next: LifeData) => {
    sharedSnapshot.current = next
    callbacks.current.onData(
      deviceImages.current
        ? withDeviceImages(withoutDeviceImages(next), deviceImages.current.read())
        : next,
    )
  }, [])

  useEffect(() => {
    if (!configured) return
    let active = true,
      unsubscribe: (() => void) | undefined
    import('./firebase-client')
      .then((client) => {
        if (!active) return
        unsubscribe = client.watchAccount((user) => {
          if (!user && !accountRef.current) return
          if (user?.uid === accountRef.current?.uid && engine.current) {
            accountRef.current = { uid: user!.uid }
            setAccount(accountRef.current)
            return
          }
          engine.current?.stop()
          engine.current = null
          deviceImages.current = null
          sharedSnapshot.current = null
          accountRef.current = user ? { uid: user.uid } : null
          setAccount(accountRef.current)
          setState(initial)
          callbacks.current.onAccountChange()
          if (!user) {
            setPhotoContext()
            publish(loadData().data)
            return
          }
          try {
            const scope = `${firebaseConfiguration.config!.projectId}:${CLOUD_WORKSPACE_ID}:${user.uid}`
            const persistent = readTrust()
            const backend = client.backendFor()
            const storage = persistent ? localStorage : sessionStorage
            deviceImages.current = photosEnabled
              ? null
              : new DeviceImageStore(storage, scope, captureDeviceImages(loadData().data))
            setPhotoContext({
              scope,
              persistent,
              download: photosEnabled ? backend.downloadPhoto : getLocalPhoto,
            })
            publish(emptyData())
            const next = new SyncEngine({
              backend,
              persistence: new CloudPersistence(storage, scope),
              readPhoto: getPhoto,
              onData: publish,
              onState: setState,
              online: () => navigator.onLine,
            })
            engine.current = next
            next.start()
          } catch (error) {
            setError(error)
          }
        }, setError)
      })
      .catch(setError)
    return () => {
      active = false
      unsubscribe?.()
      engine.current?.stop()
      engine.current = null
      deviceImages.current = null
      sharedSnapshot.current = null
      setPhotoContext()
    }
  }, [configured, photosEnabled, publish, setError])

  useEffect(() => {
    const connection = () => {
      setOnline(navigator.onLine)
      if (navigator.onLine) engine.current?.retry()
    }
    const storage = (event: StorageEvent) => {
      if (event.key?.startsWith('life-os:cloud:v1:')) engine.current?.refresh()
      if (event.key === deviceImages.current?.key) {
        try {
          publish(sharedSnapshot.current || emptyData())
        } catch (error) {
          setError(error)
        }
      }
    }
    const unload = (event: BeforeUnloadEvent) => {
      if (!trusted && engine.current?.state.pending) {
        event.preventDefault()
        event.returnValue = ''
      }
    }
    window.addEventListener('online', connection)
    window.addEventListener('offline', connection)
    window.addEventListener('storage', storage)
    window.addEventListener('beforeunload', unload)
    return () => {
      window.removeEventListener('online', connection)
      window.removeEventListener('offline', connection)
      window.removeEventListener('storage', storage)
      window.removeEventListener('beforeunload', unload)
    }
  }, [trusted, publish, setError])

  async function connect() {
    setBusy(true)
    try {
      const client = await import('./firebase-client')
      await client.connectDevice(trusted)
    } catch (error) {
      setError(error)
    } finally {
      setBusy(false)
    }
  }
  async function disconnect() {
    if (engine.current?.state.pending) {
      setError(new Error('ยังมีข้อมูลรอซิงก์ กรุณาส่งข้อมูลหรือจัดการรายการที่ชนกันก่อนลืมการเชื่อมต่อเครื่องนี้'))
      return
    }
    setBusy(true)
    try {
      await (await import('./firebase-client')).forgetDevice()
    } catch (error) {
      setError(error)
    } finally {
      setBusy(false)
    }
  }
  function save(before: LifeData, after: LifeData): boolean {
    try {
      if (account?.uid !== accountRef.current?.uid)
        throw new Error('การเชื่อมต่อเปลี่ยนระหว่างบันทึก กรุณาเปิดข้อมูลใหม่อีกครั้ง')
      const current = engine.current
      if (!current) throw new Error('กำลังเปิดข้อมูล Cloud กรุณารอสักครู่')
      if (deviceImages.current) {
        const sharedBefore = withoutDeviceImages(before)
        const sharedAfter = withoutDeviceImages(after)
        const sharedChanged = changes(sharedBefore, sharedAfter).length > 0
        if (sharedChanged && !current.state.ready) throw new Error('กำลังเปิดข้อมูล Cloud กรุณารอสักครู่')
        deviceImages.current.commit(before, after, () => {
          if (sharedChanged) current.stage(sharedBefore, sharedAfter)
          else {
            publish(sharedSnapshot.current || sharedAfter)
            setState(current.state)
          }
        })
      } else {
        if (!current.state.ready) throw new Error('กำลังเปิดข้อมูล Cloud กรุณารอสักครู่')
        current.stage(before, after)
      }
      return true
    } catch (error) {
      setError(error)
      return false
    }
  }
  async function migrateLocal() {
    const current = engine.current
    if (!current?.state.serverReady) {
      setError(new Error('รอเชื่อมต่อ Cloud ก่อนนำข้อมูลในเครื่องขึ้นไป'))
      return
    }
    setBusy(true)
    try {
      const local = loadData()
      if (local.error) throw new Error('อ่านข้อมูลในเครื่องไม่ได้ กรุณาตรวจสำเนาข้อมูลเดิมก่อน')
      const source = prepareCloudMigration(local.data, photosEnabled).data
      const merged = mergeMissing(source, current.data)
      const existingMeals = new Set(current.data.meals.map((meal) => meal.id))
      const user = accountRef.current?.uid
      const existingPreferencePhotos = new Set(preferencePhotoIds(current.data.preferences))
      for (const id of preferencePhotoIds(merged.preferences)) {
        if (existingPreferencePhotos.has(id)) continue
        const blob = await getLocalPhoto(id)
        if (!blob) throw new Error('ไม่พบรูปโปรไฟล์หรือพื้นหลังในเครื่อง กรุณานำเข้า JSON ที่รวมรูปก่อน')
        if (user !== accountRef.current?.uid)
          throw new Error('การเชื่อมต่อเปลี่ยนระหว่างย้ายข้อมูล กรุณาลองใหม่')
        await putPhoto(id, blob)
      }
      for (const meal of merged.meals) {
        if (existingMeals.has(meal.id)) continue
        if (
          !meal.photoId ||
          !source.meals.some((record) => record.id === meal.id && record.photoId === meal.photoId)
        )
          continue
        const blob = await getLocalPhoto(meal.photoId)
        if (!blob) throw new Error('รูปในเครื่องไม่ครบ กรุณานำเข้า JSON ที่รวมรูปผ่านเมนูนำเข้าก่อน')
        if (user !== accountRef.current?.uid)
          throw new Error('การเชื่อมต่อเปลี่ยนระหว่างย้ายข้อมูล กรุณาลองใหม่')
        await putPhoto(meal.photoId, blob)
      }
      if (current !== engine.current) throw new Error('การเชื่อมต่อเปลี่ยนระหว่างย้ายข้อมูล กรุณาลองใหม่')
      const latest = mergeMissing(source, current.data)
      current.stage(current.data, latest)
    } catch (error) {
      setError(error)
    } finally {
      setBusy(false)
    }
  }
  function trustDevice(value: boolean) {
    if (accountRef.current) return
    try {
      localStorage.setItem(TRUST_KEY, String(value))
      setTrusted(value)
    } catch (error) {
      setError(error)
    }
  }
  const label = !account
    ? 'บันทึกในเบราว์เซอร์นี้'
    : state.error
      ? 'Cloud ต้องการการตรวจสอบ'
      : state.conflicts.length
        ? `มี ${state.conflicts.length} รายการแก้ไขชนกัน`
        : !online
          ? `ออฟไลน์ · รอซิงก์ ${state.pending} รายการ`
          : !state.ready
            ? 'กำลังเปิดข้อมูล Cloud'
            : state.pending || state.syncing
              ? `กำลังซิงก์ ${state.pending} รายการ`
              : !state.serverReady
                ? 'กำลังตรวจข้อมูลบน Cloud'
                : 'ซิงก์กับ Cloud แล้ว'

  return {
    configured,
    photosEnabled,
    account,
    state,
    trusted,
    busy,
    online,
    label,
    active: !!account,
    isActive,
    connect,
    disconnect,
    save,
    migrateLocal,
    trustDevice,
    retry: () => engine.current?.retry(),
    resolve: async (id: string, choice: 'local' | 'remote') => {
      try {
        await engine.current?.resolve(id, choice)
      } catch (error) {
        setError(error)
      }
    },
  }
}
export type CloudSync = ReturnType<typeof useCloudSync>
