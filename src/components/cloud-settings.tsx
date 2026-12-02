import { useState } from 'react'
import { Cloud, Copy, LogIn, LogOut, RefreshCw, UploadCloud } from 'lucide-react'
import type { CloudSync } from '../lib/cloud/use-cloud-sync'
import { loadData } from '../lib/storage'
import { Button } from './ui'

export function CloudSettings({ cloud }: { cloud: CloudSync }) {
  const [local] = useState(loadData)
  const [confirmMigration, setConfirmMigration] = useState(false)
  const [copied, setCopied] = useState(false)
  const localCount =
    local.data.tasks.length +
    local.data.events.length +
    local.data.goals.length +
    local.data.notes.length +
    local.data.meals.length +
    local.data.workouts.length
  return (
    <section data-page-label="Cloud" className="settings-section cloud-settings">
      <h3>
        <Cloud size={18} /> ข้อมูลบน Cloud
      </h3>
      {!cloud.configured ? (
        <p>ยังไม่ได้เปิดใช้งานการเชื่อมต่อ Firebase คุณบันทึกในเครื่องและใช้ไฟล์ JSON ได้เหมือนเดิม</p>
      ) : !cloud.account ? (
        <>
          <p>ใช้บัญชี Google เดียวกันบนมือถือ คอม และเว็บทั้งสองลิงก์ เพื่อเปิดข้อมูลชุดเดียวกัน</p>
          <label className="preference-check">
            <input
              type="checkbox"
              checked={cloud.trusted}
              onChange={(event) => cloud.trustDevice(event.target.checked)}
            />
            นี่คือเครื่องส่วนตัว เก็บสำเนาข้อมูลและรูปไว้ใช้ตอนออฟไลน์ได้
          </label>
          {!cloud.trusted && <p>สำเนาจะอยู่เฉพาะเซสชันนี้ หากยังมีข้อมูลรอส่ง ให้ซิงก์ก่อนปิดแท็บ</p>}
          <Button disabled={cloud.busy} onClick={() => void cloud.signIn()}>
            <LogIn size={17} /> เข้าสู่ระบบด้วย Google
          </Button>
        </>
      ) : (
        <>
          <p className="cloud-account">
            {cloud.account.displayName || 'บัญชีของคุณ'}
            <br />
            {cloud.account.email}
          </p>
          <p role="status" className="cloud-sync-reading">
            {cloud.label}
          </p>
          <div className="cloud-account-id">
            <span>รหัสบัญชี</span>
            <code>{cloud.account.uid}</code>
            <button
              className="icon-button"
              aria-label="คัดลอกรหัสบัญชี"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(cloud.account!.uid)
                  setCopied(true)
                } catch {
                  setCopied(false)
                }
              }}
            >
              <Copy size={16} />
            </button>
            {copied && <small role="status">คัดลอกแล้ว</small>}
          </div>
          {cloud.state.ready && localCount > 0 && !local.error && (
            <div className="cloud-migration">
              <p>
                พบข้อมูลในเบราว์เซอร์เดิม {localCount} รายการ สามารถนำมารวมกับ Cloud ได้
                รายการที่มีรหัสซ้ำจะเก็บข้อมูลบน Cloud ไว้
              </p>
              {confirmMigration ? (
                <div className="button-row">
                  <Button
                    disabled={cloud.busy || !cloud.state.serverReady || !cloud.online}
                    onClick={async () => {
                      await cloud.migrateLocal()
                      setConfirmMigration(false)
                    }}
                  >
                    ยืนยันรวมข้อมูลเดิม
                  </Button>
                  <Button disabled={cloud.busy} onClick={() => setConfirmMigration(false)}>
                    ยกเลิก
                  </Button>
                </div>
              ) : (
                <Button
                  disabled={cloud.busy || !cloud.state.serverReady || !cloud.online}
                  onClick={() => setConfirmMigration(true)}
                >
                  <UploadCloud size={17} /> นำข้อมูลในเครื่องขึ้น Cloud
                </Button>
              )}
            </div>
          )}
          {cloud.state.conflicts.map((conflict) => (
            <div key={conflict.local.operationId} className="cloud-conflict">
              <h4>
                มีการแก้ไขพร้อมกัน:{' '}
                {String(
                  conflict.local.value?.title ||
                    conflict.local.value?.activity ||
                    conflict.local.kind,
                )}
              </h4>
              <p>เลือกข้อมูลที่ต้องการเก็บ การเปลี่ยนแปลงอื่นยังอยู่ในคิว</p>
              <div className="cloud-conflict-values">
                <details>
                  <summary>ข้อมูลเครื่องนี้</summary>
                  <pre>{JSON.stringify(conflict.local.value, null, 2)}</pre>
                </details>
                <details>
                  <summary>ข้อมูลบน Cloud</summary>
                  <pre>{JSON.stringify(conflict.remote?.value ?? null, null, 2)}</pre>
                </details>
              </div>
              <div className="button-row">
                <Button onClick={() => void cloud.resolve(conflict.local.operationId, 'remote')}>
                  ใช้ข้อมูล Cloud
                </Button>
                <Button onClick={() => void cloud.resolve(conflict.local.operationId, 'local')}>
                  ใช้ข้อมูลเครื่องนี้
                </Button>
              </div>
            </div>
          ))}
          <div className="button-row">
            <Button disabled={cloud.busy || !cloud.online} onClick={cloud.retry}>
              <RefreshCw size={16} /> ลองซิงก์อีกครั้ง
            </Button>
            <Button
              disabled={cloud.busy || cloud.state.pending > 0}
              onClick={() => void cloud.signOut()}
            >
              <LogOut size={16} /> ออกจากระบบ Cloud
            </Button>
          </div>
          {cloud.state.pending > 0 && (
            <p>มี {cloud.state.pending} การเปลี่ยนแปลงรอส่ง กรุณาซิงก์หรือจัดการรายการที่ชนกันก่อนออกจากระบบ</p>
          )}
          <p>
            {cloud.trusted ? 'มีสำเนาออฟไลน์ในเครื่องส่วนตัวนี้' : 'ใช้สำเนาเฉพาะเซสชันนี้'} ·
            ข้อมูลในเบราว์เซอร์เดิมยังเก็บแยกไว้
          </p>
        </>
      )}
      {cloud.state.error && (
        <p className="form-error" role="alert">
          {cloud.state.error}
        </p>
      )}
    </section>
  )
}
