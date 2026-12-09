import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { emptyData } from '../src/lib/model'
import { newJournal } from '../src/lib/journal'
import { settingsPart } from './helpers'

const sample = (date: string, title: string, body: string) => ({
  ...newJournal(date),
  title,
  body,
  highlight: 'ได้ใช้เวลากับตัวเอง',
  mood: 'good' as const,
})
test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.clock.install({ time: new Date('2026-12-06T03:00:00Z') })
  await page.goto('/#journal')
})

test('writes a day, reads monthly/yearly books, searches, and downloads a complete book', async ({
  page,
}, info) => {
  await page.getByLabel('ชื่อเรื่องบันทึก', { exact: true }).fill('วันอาทิตย์ที่ช้าลง')
  await page.getByRole('button', { name: 'ดี', exact: true }).click()
  await page
    .getByLabel('บันทึกประจำวัน', { exact: true })
    .fill('วันนี้ได้อ่านหนังสือและวิดพื้น\nมีเวลาให้ตัวเองมากขึ้น')
  await page.getByLabel('เรื่องสำคัญของวัน', { exact: false }).fill('กลับมาจดบันทึกอีกครั้ง')
  await page.getByRole('button', { name: 'บันทึกลงสมุด', exact: true }).click()
  await expect(page.getByText('บันทึกลงเล่มแล้ว', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('ชื่อเรื่องบันทึก', { exact: true })).toHaveValue('วันอาทิตย์ที่ช้าลง')
  await page.getByRole('button', { name: 'รายเดือน', exact: true }).click()
  await expect(page.getByRole('article', { name: 'หน้าหนังสือ' })).toContainText('กลับมาจดบันทึกอีกครั้ง')
  await page.getByLabel('ค้นในเล่มนี้').fill('ไม่พบแน่นอน')
  await expect(page.getByText('ไม่มีหน้าที่ตรงกับคำค้น')).toBeVisible()
  await page.getByLabel('ค้นในเล่มนี้').fill('')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'ดาวน์โหลดเล่มนี้' }).click()
  expect(await readFile((await (await download).path())!, 'utf8')).toContain('กลับมาจดบันทึกอีกครั้ง')
  await page.screenshot({ path: info.outputPath('journal-month-desktop.png') })
  await page.getByRole('button', { name: 'รายปี', exact: true }).click()
  await expect(page.locator('.diary-cover')).toHaveCount(12)
  await page.screenshot({ path: info.outputPath('journal-year-desktop.png') })
  await page.getByRole('button', { name: 'เปิดอ่านทั้งปี' }).click()
  await expect(page.locator('.diary-prose')).toContainText('มีเวลาให้ตัวเองมากขึ้น')
  const bounds = await page.evaluate(() => ({
    h: innerHeight,
    sh: document.documentElement.scrollHeight,
    w: innerWidth,
    sw: document.documentElement.scrollWidth,
  }))
  expect(bounds.sh).toBeLessThanOrEqual(bounds.h + 1)
  expect(bounds.sw).toBeLessThanOrEqual(bounds.w)
})

test('keeps a draft through routes and reload, then deletes only the selected day', async ({
  page,
}) => {
  await page.getByLabel('บันทึกประจำวัน', { exact: true }).fill('ฉบับร่างที่ต้องไม่หาย')
  await page.evaluate(() => {
    location.hash = 'calendar'
  })
  await expect(page.getByRole('heading', { name: 'เวลาของคุณ' })).toBeVisible()
  await page.evaluate(() => {
    location.hash = 'journal'
  })
  await expect(page.getByLabel('บันทึกประจำวัน', { exact: true })).toHaveValue('ฉบับร่างที่ต้องไม่หาย')
  page.once('dialog', (dialog) => void dialog.accept())
  await page.reload()
  await expect(page.getByLabel('บันทึกประจำวัน', { exact: true })).toHaveValue('ฉบับร่างที่ต้องไม่หาย')
  await page.getByRole('button', { name: 'บันทึกลงสมุด', exact: true }).click()
  await page.getByRole('button', { name: 'ลบหน้านี้', exact: true }).click()
  await page.getByRole('button', { name: 'เก็บไว้', exact: true }).click()
  await expect(page.getByLabel('บันทึกประจำวัน', { exact: true })).toHaveValue('ฉบับร่างที่ต้องไม่หาย')
  await page.getByRole('button', { name: 'ลบหน้านี้', exact: true }).click()
  await page.getByRole('button', { name: 'ยืนยันลบบันทึก', exact: true }).click()
  await page.getByRole('button', { name: 'รายเดือน', exact: true }).click()
  await expect(page.getByText('เล่มนี้ยังรอเรื่องราวของคุณ')).toBeVisible()
})

test('customizes a profile, exports its photo with journals, and restores on another browser', async ({
  page,
  browser,
}, info) => {
  await page.getByLabel('บันทึกประจำวัน', { exact: true }).fill('บันทึกที่จะไปกับ JSON')
  await page.getByRole('button', { name: 'บันทึกลงสมุด', exact: true }).click()
  await page.getByRole('button', { name: 'สำรองข้อมูล', exact: true }).click()
  let dialog = page.getByRole('dialog')
  await settingsPart(dialog, 'โปรไฟล์')
  await dialog.getByLabel('ชื่อที่แสดง', { exact: true }).fill('Supavit Journal')
  await dialog
    .getByLabel('อัปโหลดรูปโปรไฟล์', { exact: true })
    .setInputFiles('public/images/supavit.jpg')
  await expect(dialog.getByRole('button', { name: 'บันทึกโปรไฟล์', exact: true })).toBeEnabled()
  await dialog.getByLabel('ตำแหน่งรูปแนวตั้ง', { exact: true }).fill('18')
  await dialog.getByRole('button', { name: 'บันทึกโปรไฟล์', exact: true }).click()
  await expect(dialog.getByRole('status')).toHaveText('บันทึกโปรไฟล์แล้ว')
  await page.screenshot({ path: info.outputPath('custom-profile-desktop.png') })
  await settingsPart(dialog, 'สำรอง')
  const downloading = page.waitForEvent('download')
  await dialog.getByRole('button', { name: 'ส่งออกข้อมูล', exact: true }).click()
  const raw = await readFile((await (await downloading).path())!, 'utf8')
  const backup = JSON.parse(raw)
  expect(backup.preferences.profileName).toBe('Supavit Journal')
  expect(backup.photos.map((photo: { id: string }) => photo.id)).toContain(
    backup.preferences.profilePhotoId,
  )
  expect(backup.journal[0].body).toBe('บันทึกที่จะไปกับ JSON')
  const context = await browser.newContext()
  try {
    const other = await context.newPage()
    await other.goto('/#overview')
    await other.getByRole('button', { name: 'สำรองข้อมูล', exact: true }).click()
    dialog = other.getByRole('dialog')
    await dialog.getByLabel('เลือกไฟล์สำรอง Life OS', { exact: true }).setInputFiles({
      name: 'backup.json',
      mimeType: 'application/json',
      buffer: Buffer.from(raw),
    })
    await settingsPart(dialog, 'นำเข้า')
    await dialog.getByRole('button', { name: 'ยืนยันแทนที่ข้อมูล', exact: true }).click()
    await dialog.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
    await expect(
      other.getByRole('button', { name: 'Supavit Journal · ตั้งค่าและข้อมูล', exact: true }),
    ).toBeVisible()
    const photo = other.locator('.header-profile img')
    await expect(photo).toHaveAttribute('src', /^blob:/)
    await expect
      .poll(() => photo.evaluate((node) => (node as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0)
    await other.reload()
    await expect(other.locator('.personal-scene-copy')).toContainText('Supavit Journal')
    await other.goto('/#journal')
    await expect(other.locator('.diary-stats dd').first()).toContainText('1')
  } finally {
    await context.close()
  }
})

test('reads long pages on mobile and dark theme without horizontal or document overflow', async ({
  page,
}, info) => {
  const data = emptyData()
  data.preferences.theme = 'gold'
  data.journal = [
    sample('2026-11-30', 'เดือนก่อน', 'เรื่องก่อนหน้า'),
    sample('2026-12-01', 'เริ่มเดือน', 'ข้อความยาว'.repeat(150)),
    sample('2026-12-06', 'วันดี ๆ', 'วันนี้มีความสุข'),
  ]
  await page.evaluate((data) => localStorage.setItem('life-os:data:v1', JSON.stringify(data)), data)
  await page.reload()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'รายเดือน', exact: true }).click()
  await expect(page.getByRole('article', { name: 'หน้าหนังสือ' })).toContainText('วันนี้มีความสุข')
  await page.getByRole('button', { name: 'หน้าบันทึกก่อนหน้า' }).click()
  await expect(page.locator('.diary-prose')).toContainText('ข้อความยาว')
  await page.locator('.diary-reading-page').scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('journal-month-mobile-gold.png') })
  const bounds = await page.evaluate(() => ({
    h: innerHeight,
    sh: document.documentElement.scrollHeight,
    w: innerWidth,
    sw: document.documentElement.scrollWidth,
  }))
  expect(bounds.sh).toBeLessThanOrEqual(bounds.h + 1)
  expect(bounds.sw).toBeLessThanOrEqual(bounds.w)
  await page.getByRole('button', { name: 'รายปี', exact: true }).click()
  await expect(page.locator('.diary-cover')).toHaveCount(12)
  await page.screenshot({ path: info.outputPath('journal-year-mobile-gold.png') })
})

test('keeps an open draft when another tab edits the same day and lets the user open the latest copy', async ({
  page,
}) => {
  await page.getByLabel('บันทึกประจำวัน', { exact: true }).fill('ฉบับร่างของเครื่องนี้')
  const updated = { ...emptyData(), journal: [sample('2026-12-06', 'ฉบับใหม่', 'ข้อความจากอีกหน้าต่าง')] }
  await page.evaluate((data) => {
    const value = JSON.stringify(data)
    localStorage.setItem('life-os:data:v1', value)
    window.dispatchEvent(new StorageEvent('storage', { key: 'life-os:data:v1', newValue: value }))
  }, updated)
  await expect(page.getByRole('button', { name: 'บันทึกลงสมุด', exact: true })).toBeDisabled()
  await expect(page.getByLabel('บันทึกประจำวัน', { exact: true })).toHaveValue('ฉบับร่างของเครื่องนี้')
  await page.getByRole('button', { name: 'เปิดฉบับล่าสุด', exact: true }).click()
  await expect(page.getByLabel('บันทึกประจำวัน', { exact: true })).toHaveValue('ข้อความจากอีกหน้าต่าง')
  await expect(page.getByRole('button', { name: 'บันทึกลงสมุด', exact: true })).toBeEnabled()
})

test('turns long mobile book pages at their beginning, including long-to-short pages and contents navigation', async ({
  page,
}, info) => {
  const data = emptyData()
  data.preferences.theme = 'gold'
  data.journal = [
    sample('2026-12-01', 'บทแรก', 'เรื่องยาวหน้าแรก\n'.repeat(60)),
    sample('2026-12-02', 'บทที่สอง', 'เรื่องยาวหน้าที่สอง\n'.repeat(60)),
    sample('2026-12-03', 'บทสั้น', 'หน้าสั้นที่อ่านครบได้ทันที'),
  ]
  await page.evaluate((data) => localStorage.setItem('life-os:data:v1', JSON.stringify(data)), data)
  await page.reload()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'รายเดือน', exact: true }).click()
  await page
    .getByRole('navigation', { name: 'สารบัญบันทึก' })
    .getByRole('button', { name: /บทแรก/ })
    .click()
  const atBeginning = async (exact = true) => {
    if (!exact) {
      await expect(page.locator('.diary-reading-scroll > h2')).toBeInViewport()
      const offset = await page.evaluate(
        () =>
          document.querySelector('.diary-reading-page')!.getBoundingClientRect().top -
          document.querySelector('.diary-layout')!.getBoundingClientRect().top,
      )
      expect(offset).toBeGreaterThanOrEqual(-1)
      return
    }
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const container = document.querySelector('.diary-layout')!.getBoundingClientRect()
          const reader = document.querySelector('.diary-reading-page')!.getBoundingClientRect()
          return Math.abs(reader.top - container.top)
        }),
      )
      .toBeLessThan(2)
  }
  await atBeginning()
  await page.locator('.diary-layout').evaluate((node) => {
    node.scrollTop = node.scrollHeight
  })
  await page.getByRole('button', { name: 'หน้าบันทึกถัดไป' }).click()
  await expect(page.locator('.diary-prose')).toContainText('เรื่องยาวหน้าที่สอง')
  await atBeginning()
  await page.screenshot({ path: info.outputPath('mobile-long-to-long.png') })
  await page.locator('.diary-layout').evaluate((node) => {
    node.scrollTop = node.scrollHeight
  })
  await page.getByRole('button', { name: 'หน้าบันทึกถัดไป' }).click()
  await expect(page.locator('.diary-prose')).toContainText('หน้าสั้นที่อ่านครบได้ทันที')
  await atBeginning(false)
  await page.screenshot({ path: info.outputPath('mobile-long-to-short.png') })
})
