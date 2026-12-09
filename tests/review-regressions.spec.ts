import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { emptyData } from '../src/lib/model'
import { settingsPart } from './helpers'

async function remotePreferences(page: Page, patch: Record<string, unknown>) {
  await page.evaluate((patch) => {
    const key = 'life-os:data:v1'
    const data = JSON.parse(localStorage.getItem(key)!)
    data.preferences = { ...data.preferences, ...patch }
    const newValue = JSON.stringify(data)
    localStorage.setItem(key, newValue)
    window.dispatchEvent(new StorageEvent('storage', { key, newValue }))
  }, patch)
}

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-09T03:00:00Z') })
  await page.goto('/#overview')
  await page.evaluate(
    (data) => localStorage.setItem('life-os:data:v1', JSON.stringify(data)),
    emptyData(),
  )
  await page.reload()
})

test('a failed journal save keeps the draft retryable without creating a false conflict', async ({
  page,
}) => {
  await page.goto('/#journal')
  await page.getByLabel('บันทึกประจำวัน', { exact: true }).fill('ฉบับร่างที่ต้องไม่หายเมื่อพื้นที่เต็ม')
  await page.evaluate(() => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === 'life-os:data:v1') throw new DOMException('full', 'QuotaExceededError')
      original.call(this, key, value)
    }
    Object.assign(window, { restoreStorage: () => (Storage.prototype.setItem = original) })
  })
  await page.getByRole('button', { name: 'บันทึกลงสมุด', exact: true }).click()
  await expect(page.getByRole('button', { name: 'บันทึกลงสมุด', exact: true })).toBeEnabled()
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('life-os:data:v1')!).journal),
  ).toEqual([])
  await page.evaluate(() => (window as unknown as { restoreStorage: () => void }).restoreStorage())
  await page.getByRole('button', { name: 'บันทึกลงสมุด', exact: true }).click()
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage.getItem('life-os:data:v1')!).journal.length),
    )
    .toBe(1)
  await page.reload()
  await expect(page.getByLabel('บันทึกประจำวัน', { exact: true })).toHaveValue(
    'ฉบับร่างที่ต้องไม่หายเมื่อพื้นที่เต็ม',
  )
})

test('profile edits cannot silently overwrite a profile updated in another tab', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'สำรองข้อมูล', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await settingsPart(dialog, 'โปรไฟล์')
  await dialog.getByLabel('ชื่อที่แสดง', { exact: true }).fill('Local draft')
  await remotePreferences(page, {
    profileName: 'Remote name',
    profilePhotoPosition: 70,
    profilePhotoZoom: 1.8,
  })
  await dialog.getByRole('button', { name: 'บันทึกโปรไฟล์', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('ฉบับใหม่')
  await expect(dialog.getByLabel('ชื่อที่แสดง', { exact: true })).toHaveValue('Local draft')
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem('life-os:data:v1')!).preferences.profileName,
    ),
  ).toBe('Remote name')
  await dialog.getByRole('button', { name: 'เปิดโปรไฟล์ล่าสุด', exact: true }).click()
  await expect(dialog.getByLabel('ชื่อที่แสดง', { exact: true })).toHaveValue('Remote name')
  await dialog.getByLabel('ชื่อที่แสดง', { exact: true }).fill('Reviewed name')
  await dialog.getByRole('button', { name: 'บันทึกโปรไฟล์', exact: true }).click()
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem('life-os:data:v1')!).preferences.profilePhotoPosition,
    ),
  ).toBe(70)
})

test('profile saving remains retryable after local persistence fails', async ({ page }) => {
  await page.getByRole('button', { name: 'สำรองข้อมูล', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await settingsPart(dialog, 'โปรไฟล์')
  await dialog.getByLabel('ชื่อที่แสดง', { exact: true }).fill('Retry profile')
  await page.evaluate(() => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === 'life-os:data:v1') throw new DOMException('full', 'QuotaExceededError')
      original.call(this, key, value)
    }
    Object.assign(window, { restoreStorage: () => (Storage.prototype.setItem = original) })
  })
  await dialog.getByRole('button', { name: 'บันทึกโปรไฟล์', exact: true }).click()
  await expect(dialog.getByRole('button', { name: 'เปิดโปรไฟล์ล่าสุด', exact: true })).toHaveCount(0)
  await page.evaluate(() => (window as unknown as { restoreStorage: () => void }).restoreStorage())
  await dialog.getByRole('button', { name: 'บันทึกโปรไฟล์', exact: true }).click()
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('life-os:data:v1')!).preferences.profileName,
      ),
    )
    .toBe('Retry profile')
})

test('image reset uses the real default crop and stale slots require an explicit reload', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'สำรองข้อมูล', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await settingsPart(dialog, 'ภาพพื้นหลัง')
  await dialog.getByRole('button', { name: 'การ์ดงาน Eisenhower', exact: true }).click()
  await dialog.getByRole('button', { name: /Eisenhower.*มังกร/ }).click()
  const horizontal = dialog.getByLabel('ตำแหน่งภาพแนวนอน', { exact: true })
  await horizontal.fill('20')
  await dialog.getByRole('button', { name: 'บันทึกภาพพื้นหลัง', exact: true }).click()
  await dialog.getByRole('button', { name: 'คืนภาพเดิม', exact: true }).click()
  await expect(horizontal).toHaveValue('100')
  await dialog.getByRole('button', { name: 'บันทึกภาพพื้นหลัง', exact: true }).click()
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem('life-os:data:v1')!).preferences.backgroundFrames[
          'matrix-do'
        ].x,
    ),
  ).toBe(100)
  await horizontal.fill('30')
  await remotePreferences(page, { backgroundFrames: { 'matrix-do': { x: 80, y: 25, zoom: 2 } } })
  await dialog.getByRole('button', { name: 'บันทึกภาพพื้นหลัง', exact: true }).click()
  await expect(dialog.getByRole('alert')).toContainText('ฉบับใหม่')
  await dialog.getByRole('button', { name: 'คืนภาพเดิม', exact: true }).click()
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem('life-os:data:v1')!).preferences.backgroundFrames[
          'matrix-do'
        ].x,
    ),
  ).toBe(80)
  await dialog.getByRole('button', { name: 'เปิดภาพล่าสุด', exact: true }).click()
  await expect(horizontal).toHaveValue('80')
  await horizontal.fill('70')
  await remotePreferences(page, {
    backgroundFrames: {
      'matrix-do': { x: 80, y: 25, zoom: 2 },
      'matrix-schedule': { x: 45, y: 30, zoom: 1.5 },
    },
  })
  await dialog.getByRole('button', { name: 'บันทึกภาพพื้นหลัง', exact: true }).click()
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem('life-os:data:v1')!).preferences.backgroundFrames[
          'matrix-schedule'
        ].x,
    ),
  ).toBe(45)
})
