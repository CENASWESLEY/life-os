import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import { initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { ownerRules } from '../cloud-tests/owner-rules'
import { collection, getDocs } from 'firebase/firestore'
import type { DocumentData } from 'firebase/firestore'

const approved = new Set<string>()

/** Inspect only demo emulator records to verify what the browser actually sent to Firestore. */
export async function cloudRecords() {
  const environment = await initializeTestEnvironment({
    projectId: 'demo-life-os',
    firestore: { host: '127.0.0.1', port: 8080 },
  })
  try {
    let records: DocumentData[] = []
    await environment.withSecurityRulesDisabled(async (context) => {
      const snapshot = await getDocs(collection(context.firestore(), 'users/personal/records'))
      records = snapshot.docs.map((record) => record.data())
    })
    return records
  } finally {
    await environment.cleanup()
  }
}

/** Approve one anonymous UID only in the local demo emulator; preserve earlier test-device approvals. */
export async function authorizeDevice(uid: string) {
  approved.add(uid)
  const environment = await initializeTestEnvironment({
    projectId: 'demo-life-os',
    firestore: {
      host: '127.0.0.1',
      port: 8080,
      rules: ownerRules('firestore.rules', [...approved]),
    },
    storage: { host: '127.0.0.1', port: 9199, rules: ownerRules('storage.rules', [...approved]) },
  })
  await environment.cleanup()
}

/** Clear records only in the named demo emulator before an independent migration scenario. */
export async function clearCloudTestRecords() {
  const environment = await initializeTestEnvironment({
    projectId: 'demo-life-os',
    firestore: { host: '127.0.0.1', port: 8080 },
  })
  try {
    await environment.clearFirestore()
  } finally {
    await environment.cleanup()
  }
}

/** Connect an isolated browser to demo-life-os and optionally approve its anonymous UID.
 * Never use these emulator-only approvals against a real project. */
export async function login(page: Page, authorize = true, origin = 'http://127.0.0.1:5190') {
  await page.goto(`${origin}/#overview`)
  let dialog = await settings(page)
  await expect(dialog.getByRole('button', { name: /เข้าสู่ระบบ|Google/ })).toHaveCount(0)
  await dialog.getByRole('button', { name: 'เชื่อม Cloud บนเครื่องนี้', exact: true }).click()
  await expect(page.locator('.cloud-status')).toContainText('Cloud ต้องการการตรวจสอบ')
  dialog = await settings(page)
  const uid = await dialog.locator('.cloud-account-id code').innerText()
  if (authorize) {
    await authorizeDevice(uid)
    await dialog.getByRole('button', { name: 'ตรวจสิทธิ์และซิงก์อีกครั้ง', exact: true }).click()
    await expect(page.locator('.cloud-status')).toContainText('ซิงก์กับ Cloud แล้ว')
  }
  await dialog.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
  return uid
}

/** Open the app settings dialog using its stable accessible profile action. */
export async function settings(page: Page) {
  await page.getByRole('button', { name: / · ตั้งค่าและข้อมูล$/ }).click()
  return page.getByRole('dialog')
}
