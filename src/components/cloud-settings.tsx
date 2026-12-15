import { useState } from 'react'
import { Cloud, Copy, Download, Link, Unlink, RefreshCw, UploadCloud } from 'lucide-react'
import type { CloudSync } from '../lib/cloud/use-cloud-sync'
import { downloadFile, loadData } from '../lib/storage'
import { getLocalPhoto, makeBackup } from '../lib/photos'
import { dateKey } from '../lib/dates'
import { prepareCloudMigration } from '../lib/cloud/migration'
import { Button } from './ui'

/** Expose device approval, pending/conflict state and explicit local-data migration controls. */
export function CloudSettings({ cloud }: { cloud: CloudSync }) {
  const [local] = useState(loadData)
  const [confirmMigration, setConfirmMigration] = useState(false)
  const [copied, setCopied] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [backupError, setBackupError] = useState('')
  const { omittedPhotos } = prepareCloudMigration(local.data, cloud.photosEnabled)
  const localCount =
    local.data.tasks.length +
    local.data.events.length +
    local.data.goals.length +
    local.data.notes.length +
    local.data.meals.length +
    local.data.workouts.length +
    local.data.journal.length
  return (
    <section data-page-label="Cloud" className="settings-section cloud-settings">
      <h3>
        <Cloud size={18} /> ข้อมูลบน Cloud
      </h3>
      {cloud.configured && !cloud.photosEnabled && (
        <p>
          ซิงก์เฉพาะข้อความ · รูปโปรไฟล์ รูปอาหาร และภาพที่อัปโหลดเองยังไม่ซิงก์ข้ามเครื่อง รูปเดิมยังอยู่ในข้อมูล local
          และไฟล์สำรองของเครื่องต้นทาง
        </p>
      )}
      {!cloud.configured ? (
        <p>ยังไม่ได้เปิดใช้งานการเชื่อมต่อ Firebase คุณบันทึกในเครื่องและใช้ไฟล์ JSON ได้เหมือนเดิม</p>
      ) : !cloud.account ? (
        <>
          <p>
            เชื่อมมือถือและคอมกับข้อมูล Cloud ชุดเดียวกัน โดยไม่ต้องกรอกบัญชีหรือรหัสผ่าน
            เครื่องใหม่จะต้องได้รับอนุญาตครั้งแรก
          </p>
          <label className="preference-check">
            <input
              type="checkbox"
              checked={cloud.trusted}
              onChange={(event) => cloud.trustDevice(event.target.checked)}
            />
            นี่คือเครื่องส่วนตัว เก็บสำเนาข้อมูลและรูปไว้ใช้ตอนออฟไลน์ได้
          </label>
          {!cloud.trusted && (
            <p>รหัสอุปกรณ์และสำเนาจะอยู่เฉพาะเซสชันนี้ เซสชันใหม่จะต้องอนุญาตอีกครั้ง และควรซิงก์ข้อมูลก่อนปิดแท็บ</p>
          )}
          <Button disabled={cloud.busy} onClick={() => void cloud.connect()}>
            <Link size={17} /> เชื่อม Cloud บนเครื่องนี้
          </Button>
        </>
      ) : (
        <>
          <p className="cloud-account">อุปกรณ์นี้</p>
          <p role="status" className="cloud-sync-reading">
            {cloud.label}
          </p>
          <div className="cloud-account-id">
            <span>รหัสอุปกรณ์</span>
            <code>{cloud.account.uid}</code>
            <button
              className="icon-button"
              aria-label="คัดลอกรหัสอุปกรณ์"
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
          {cloud.state.error.includes('รหัสอุปกรณ์') && (
            <p>ใช้รหัสนี้อนุญาตเครื่องในขั้นตอนตั้งค่า Firebase แล้วกดตรวจสิทธิ์อีกครั้ง</p>
          )}
          {cloud.state.ready && localCount > 0 && !local.error && (
            <div className="cloud-migration">
              <p>
                พบข้อมูลในเบราว์เซอร์เดิม {localCount} รายการ สามารถนำมารวมกับ Cloud ได้
                รายการที่มีรหัสซ้ำจะเก็บข้อมูลบน Cloud ไว้
              </p>
              {!cloud.photosEnabled && omittedPhotos > 0 && (
                <p>
                  การย้ายครั้งนี้จะส่งเฉพาะข้อความ ไม่ส่งรูปที่อัปโหลด {omittedPhotos} รูป
                  ข้อมูลและรูปต้นฉบับในเครื่องเดิมยังอยู่ครบ ควรส่งออก JSON จากเครื่องเดิมเก็บไว้ก่อน
                </p>
              )}
              <Button
                disabled={exporting || cloud.busy}
                onClick={async () => {
                  setExporting(true)
                  setBackupError('')
                  try {
                    const original = loadData()
                    if (original.error) throw new Error(original.error)
                    const backup = await makeBackup(original.data, getLocalPhoto)
                    downloadFile(`life-os-local-${dateKey()}.json`, backup)
                  } catch (error) {
                    setBackupError(error instanceof Error ? error.message : 'สำรองข้อมูลเดิมไม่สำเร็จ')
                  } finally {
                    setExporting(false)
                  }
                }}
              >
                <Download size={17} /> {exporting ? 'กำลังเตรียมสำเนาเดิม…' : 'สำรองข้อมูลเดิมพร้อมรูป'}
              </Button>
              {backupError && (
                <p className="form-error" role="alert">
                  {backupError}
                </p>
              )}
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
              <RefreshCw size={16} /> ตรวจสิทธิ์และซิงก์อีกครั้ง
            </Button>
            <Button
              disabled={cloud.busy || cloud.state.pending > 0}
              onClick={() => void cloud.disconnect()}
            >
              <Unlink size={16} /> ลืมการเชื่อมต่อเครื่องนี้
            </Button>
          </div>
          <p>หากลืมเครื่องหรือล้างข้อมูลเบราว์เซอร์ การเชื่อมครั้งถัดไปจะมีรหัสใหม่และต้องอนุญาตอีกครั้ง</p>
          {cloud.state.pending > 0 && (
            <p>
              มี {cloud.state.pending} การเปลี่ยนแปลงรอส่ง
              กรุณาซิงก์หรือจัดการรายการที่ชนกันก่อนลืมการเชื่อมต่อเครื่องนี้
            </p>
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
