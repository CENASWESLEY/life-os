import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { settingsPart } from './helpers'

test('overview journal opens today, focus is on the right, and royal motion respects pause', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.clock.install({ time: new Date('2026-12-06T03:00:00Z') })
  await page.goto('/?theme=aurora#overview')
  await expect(page.locator('.overview-journal-card')).toHaveAttribute('data-sign', 'sagittarius')
  const journal = await page.locator('.studio-journal').boundingBox()
  const focus = await page.locator('.studio-focus-right').boundingBox()
  expect(focus!.x).toBeGreaterThan(journal!.x + journal!.width)
  await page.getByRole('button', { name: 'เปิดสมุดบันทึกวันนี้', exact: true }).click()
  await expect(page.getByLabel('วันที่บันทึก', { exact: true })).toHaveValue('2026-12-06')
  await page
    .getByLabel('ชื่อเรื่องบันทึก', { exact: true })
    .fill('วันนี้ได้กลับมาจดบันทึกอีกครั้งและมีเรื่องราวมากมายที่อยากเก็บไว้อ่านในอนาคต')
  await page.getByLabel('บันทึกประจำวัน', { exact: true }).fill('เนื้อหาบันทึกที่ยาวขึ้น '.repeat(20))
  await page.getByRole('button', { name: 'บันทึกลงสมุด', exact: true }).click()
  await page.goto('/#overview')
  await page.getByRole('button', { name: 'สลับโหมดราชสำนัก', exact: true }).click()
  await expect(page.locator('.royal-scene')).toBeVisible()
  await expect(page.locator('.gilded-border > i')).toHaveCSS('animation-play-state', 'running')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('.royal-scene')).toHaveCSS('animation-play-state', 'paused')
  await expect(page.locator('.gilded-border > i')).toHaveCSS('animation-play-state', 'paused')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(page.locator('.royal-scene')).toHaveCSS('animation-play-state', 'paused')
  await expect(page.locator('.gilded-border > i')).toHaveCSS('animation-play-state', 'paused')
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: false })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.getByRole('button', { name: 'หยุดการเคลื่อนไหว', exact: true }).click()
  await expect(page.locator('.royal-scene')).toHaveCSS('animation-play-state', 'paused')
  await expect(page.locator('.gilded-border > i')).toHaveCSS('animation-play-state', 'paused')
  await page.goto('/#journal')
  await expect(page.locator('.royal-scene')).toHaveCount(0)
  await page.goto('/#overview')
  for (const size of [
    { width: 1280, height: 720 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(size)
    await expect(page.locator('.overview-journal-card')).toBeInViewport({ ratio: 1 })
    const card = await page.locator('.overview-journal-card').boundingBox()
    const action = await page.locator('.overview-journal-action').boundingBox()
    expect(action!.y + action!.height).toBeLessThanOrEqual(card!.y + card!.height - 8)
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollHeight > innerHeight ||
          document.documentElement.scrollWidth > innerWidth,
      ),
    ).toBe(false)
  }
})

test('custom background saves, exports, restores in another browser, and resets to default', async ({
  page,
  browser,
}) => {
  await page.goto('/#overview')
  await page.getByRole('button', { name: / · ตั้งค่าและข้อมูล$/ }).click()
  const dialog = page.getByRole('dialog')
  await settingsPart(dialog, 'ภาพพื้นหลัง')
  await expect(dialog.getByLabel('ความชัดภาพพื้นหลัง', { exact: true })).toHaveValue('75')
  await dialog
    .getByLabel('อัปโหลดภาพพื้นหลัง', { exact: true })
    .setInputFiles('public/images/supavit.jpg')
  await expect(dialog.getByRole('button', { name: 'บันทึกภาพพื้นหลัง', exact: true })).toBeEnabled()
  await dialog.getByLabel('ตำแหน่งภาพพื้นหลัง', { exact: true }).fill('25')
  await dialog.getByRole('button', { name: 'บันทึกภาพพื้นหลัง', exact: true }).click()
  await expect(dialog.getByRole('status')).toContainText('บันทึกภาพพื้นหลังแล้ว')
  await dialog.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
  await expect
    .poll(() =>
      page
        .locator('.insight-rose')
        .evaluate((node) => getComputedStyle(node, '::before').backgroundImage),
    )
    .toMatch(/^url\("blob:/)
  await page.reload()
  await expect
    .poll(() =>
      page
        .locator('.insight-rose')
        .evaluate((node) => getComputedStyle(node, '::before').backgroundPosition),
    )
    .toBe('50% 25%')
  await page.getByRole('button', { name: 'สำรองข้อมูล', exact: true }).click()
  await settingsPart(page.getByRole('dialog'), 'สำรอง')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'ส่งออกข้อมูล', exact: true }).click()
  const download = await downloading
  const bytes = await readFile((await download.path())!)
  const data = JSON.parse(bytes.toString())
  expect(data.photos.map((photo: { id: string }) => photo.id)).toContain(
    data.preferences.backgroundImages['overview-food'],
  )
  const context = await browser.newContext()
  try {
    const other = await context.newPage()
    await other.goto('/#overview')
    await other.getByRole('button', { name: 'สำรองข้อมูล', exact: true }).click()
    const settings = other.getByRole('dialog')
    await settings
      .getByLabel('เลือกไฟล์สำรอง Life OS', { exact: true })
      .setInputFiles({ name: 'appearance.json', mimeType: 'application/json', buffer: bytes })
    await settingsPart(settings, 'นำเข้า')
    await settings.getByRole('button', { name: 'ยืนยันแทนที่ข้อมูล', exact: true }).click()
    await settingsPart(settings, 'ภาพพื้นหลัง')
    await settings.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
    await expect
      .poll(() =>
        other
          .locator('.insight-rose')
          .evaluate((node) => getComputedStyle(node, '::before').backgroundImage),
      )
      .toMatch(/^url\("blob:/)
    await other.getByRole('button', { name: / · ตั้งค่าและข้อมูล$/ }).click()
    await settingsPart(settings, 'ภาพพื้นหลัง')
    await settings.getByRole('button', { name: 'คืนภาพเดิม', exact: true }).click()
    await settings.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
    await expect
      .poll(() =>
        other
          .locator('.insight-rose')
          .evaluate((node) => getComputedStyle(node, '::before').backgroundImage),
      )
      .toContain('steak.jpg')
  } finally {
    await context.close()
  }
})
