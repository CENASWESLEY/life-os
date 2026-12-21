import { fillField, selectField, settingsPart } from './helpers'
import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-28T03:00:00Z') })
  await page.goto('/#overview')
})

test('captures, schedules, completes and persists a task without changing its deadline', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'จดเรื่องแรก', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await fillField(dialog, 'สิ่งที่ต้องทำ', 'ส่งงานออกแบบ')
  await fillField(dialog, 'กำหนดส่ง', '2026-11-30')
  await dialog.getByRole('button', { name: 'เก็บไว้', exact: true }).click()
  await page.getByRole('button', { name: 'เปิดเมนูหลัก', exact: true }).click()
  await page
    .getByRole('navigation', { name: 'เมนูหลัก', exact: true })
    .getByRole('button', { name: /^งาน/ })
    .click()
  await page.getByRole('button', { name: 'Inbox (1)', exact: true }).click()
  await page.getByRole('button', { name: 'ส่งงานออกแบบ', exact: false }).click()
  await selectField(dialog, 'ความสำคัญ', 'schedule')
  await fillField(dialog, 'วันที่ตั้งใจทำ', '2026-11-28')
  await fillField(dialog, 'เริ่มเวลา', '14:00')
  await dialog.getByRole('button', { name: 'บันทึก', exact: true }).click()
  await page.reload()
  await page.getByRole('button', { name: 'รายการ', exact: true }).click()
  await expect(page.locator('.task-title')).toHaveText('ส่งงานออกแบบ')
  await page.getByRole('button', { name: 'ส่งงานออกแบบ', exact: false }).click()
  await expect(dialog.getByLabel('กำหนดส่ง', { exact: true })).toHaveValue('2026-11-30')
  await dialog.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
  await page.getByRole('button', { name: 'เปิดเมนูหลัก', exact: true }).click()
  await page
    .getByRole('navigation', { name: 'เมนูหลัก', exact: true })
    .getByRole('button', { name: 'ปฏิทิน', exact: true })
    .click()
  await expect(page.locator('.week-event')).toContainText('ส่งงานออกแบบ')
  await page.getByRole('button', { name: 'เปิดเมนูหลัก', exact: true }).click()
  await page
    .getByRole('navigation', { name: 'เมนูหลัก', exact: true })
    .getByRole('button', { name: 'งาน', exact: true })
    .click()
  await page.getByRole('checkbox', { name: 'ทำ ส่งงานออกแบบ เสร็จ' }).click()
  await page.reload()
  await page.locator('.station-filter select').selectOption('done')
  await expect(page.getByRole('checkbox', { name: 'ทำ ส่งงานออกแบบ เสร็จ' })).toBeChecked()
})

test('creates goals and journal entries, finds content, and preserves linked tasks when deleting a goal', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'เปิดเมนูหลัก', exact: true }).click()
  await page
    .getByRole('navigation', { name: 'เมนูหลัก', exact: true })
    .getByRole('button', { name: 'เป้าหมาย', exact: true })
    .click()
  await page.getByRole('button', { name: 'ตั้งเป้าหมายแรก', exact: true }).click()
  let dialog = page.getByRole('dialog')
  await fillField(dialog, 'สิ่งที่อยากไปให้ถึง', 'อ่านให้ได้หกเล่ม')
  await fillField(dialog, 'หน่วย', 'เล่ม')
  await fillField(dialog, 'เป้าหมาย', '6')
  await dialog.getByRole('button', { name: 'เก็บไว้', exact: true }).click()
  await page.getByRole('button', { name: 'เพิ่มงานให้เป้าหมาย', exact: true }).click()
  await fillField(dialog, 'สิ่งที่ต้องทำ', 'อ่านบทแรก')
  await expect(dialog.getByLabel('เชื่อมกับเป้าหมาย', { exact: true })).not.toHaveValue('')
  await dialog.getByRole('button', { name: 'เก็บไว้', exact: true }).click()
  await page.getByRole('button', { name: 'อัปเดตความคืบหน้า', exact: true }).click()
  await fillField(dialog, 'ทำได้แล้ว', '2')
  const completed = dialog.getByLabel('ทำได้แล้ว', { exact: true })
  await expect(completed).toHaveValue('2')
  await completed.press('Tab')
  await expect(completed).toHaveValue('2')
  await dialog.getByRole('button', { name: 'บันทึก', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage.getItem('life-os:data:v1')!).goals[0].current),
    )
    .toBe(2)
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2')
  await page.getByRole('button', { name: 'อัปเดตความคืบหน้า', exact: true }).click()
  await dialog.getByRole('button', { name: 'ลบรายการ', exact: true }).click()
  await dialog.getByRole('button', { name: 'ลบรายการนี้', exact: true }).click()
  await page.getByRole('button', { name: 'ค้นหาทั้งระบบ', exact: true }).click()
  await page.getByRole('searchbox', { name: 'ค้นหาทั้งระบบ', exact: true }).fill('อ่านบทแรก')
  await expect(page.locator('.search-result')).toHaveCount(1)
  await page.locator('.search-result').click()
  dialog = page.getByRole('dialog')
  await expect(dialog.getByLabel('เชื่อมกับเป้าหมาย', { exact: true })).toHaveValue('')
  await dialog.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
  await page.goto('/#journal')
  await page.getByLabel('ชื่อเรื่องบันทึก', { exact: true }).fill('บันทึกความสนใจ')
  await page.getByLabel('บันทึกประจำวัน', { exact: true }).fill('อยากลองเรียนเซรามิก')
  await page.getByRole('button', { name: 'บันทึกลงสมุด', exact: true }).click()
  await page.reload()
  await expect(page.getByLabel('บันทึกประจำวัน', { exact: true })).toHaveValue('อยากลองเรียนเซรามิก')
})

test('shows real scheduling conflicts and rejects an invalid appointment', async ({ page }) => {
  await page.getByRole('button', { name: 'ลองข้อมูลตัวอย่าง', exact: true }).click()
  await page.getByRole('button', { name: 'เปิดเมนูหลัก', exact: true }).click()
  await page
    .getByRole('navigation', { name: 'เมนูหลัก', exact: true })
    .getByRole('button', { name: 'ปฏิทิน', exact: true })
    .click()
  await page.locator('.station-title').getByRole('button', { name: 'จดเพิ่ม', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await fillField(dialog, 'ชื่อนัดหมาย', 'นัดที่เวลาชน')
  await fillField(dialog, 'เริ่ม', '13:30')
  await fillField(dialog, 'สิ้นสุด', '12:30')
  await dialog.getByRole('button', { name: 'เก็บไว้', exact: true }).click()
  await expect(dialog.getByRole('alert')).toBeVisible()
  await fillField(dialog, 'สิ้นสุด', '14:30')
  await dialog.getByRole('button', { name: 'เก็บไว้', exact: true }).click()
  await page.getByRole('button', { name: 'วัน', exact: true }).click()
  await expect(page.locator('.conflict-label')).toHaveCount(2)
})

test('exports and validates a backup before replacing data', async ({ page }, testInfo) => {
  await page.getByRole('button', { name: 'ลองข้อมูลตัวอย่าง', exact: true }).click()
  await page.getByRole('button', { name: 'สำรองข้อมูล', exact: true }).click()
  const dialog = page.getByRole('dialog')
  const downloadPromise = page.waitForEvent('download')
  await settingsPart(dialog, 'สำรอง')
  await dialog.getByRole('button', { name: 'ส่งออกข้อมูล', exact: true }).click()
  const download = await downloadPromise,
    backupPath = testInfo.outputPath('backup.json')
  await download.saveAs(backupPath)
  const backup = JSON.parse(await readFile(backupPath, 'utf8'))
  expect(backup.version).toBe(1)
  expect(backup.tasks).toHaveLength(6)
  const fileInput = dialog.getByLabel('เลือกไฟล์สำรอง Life OS', { exact: true })
  await settingsPart(dialog, 'นำเข้า')
  await fileInput.setInputFiles({
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"version":999}'),
  })
  await expect(dialog.getByRole('alert')).toBeVisible()
  await settingsPart(dialog, 'ข้อมูล')
  await expect(dialog.getByText('6 งาน', { exact: true })).toBeVisible()
  await settingsPart(dialog, 'นำเข้า')
  backup.tasks[0].title = 'งานจากสำเนา'
  await fileInput.setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  })
  await expect(dialog.getByRole('button', { name: 'ยืนยันแทนที่ข้อมูล' })).toBeVisible()
  await dialog.getByRole('button', { name: 'ยืนยันแทนที่ข้อมูล' }).click()
  await dialog.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
  await expect(page.locator('.task-title').filter({ hasText: 'งานจากสำเนา' })).toBeVisible()
})

test('protects unreadable stored data from silent overwrites', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('life-os:data:v1', 'original-unreadable-data'))
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('อ่านข้อมูลเดิมไม่ได้')
  await page.getByRole('button', { name: 'จดเรื่องแรก', exact: true }).click()
  await fillField(page.getByRole('dialog'), 'สิ่งที่ต้องทำ', 'งานชั่วคราว')
  await page.getByRole('dialog').getByRole('button', { name: 'เก็บไว้', exact: true }).click()
  expect(await page.evaluate(() => localStorage.getItem('life-os:data:v1'))).toBe(
    'original-unreadable-data',
  )
})

test('archives weekly reflection and resets data only after an explicit confirmation', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'เปิดเมนูหลัก', exact: true }).click()
  await page
    .locator('#life-navigation')
    .getByRole('button', { name: 'ทบทวนสัปดาห์', exact: true })
    .click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'เขียนการทบทวน', exact: true }).click()
  await fillField(dialog, 'สัปดาห์นี้มีอะไรที่ดี และอยากปรับอะไร', 'ได้กันเวลาให้เป้าหมายแล้ว')
  await fillField(dialog, 'สิ่งสำคัญของสัปดาห์หน้า', 'อ่านหนังสือต่อเนื่อง')
  await dialog.getByRole('button', { name: 'เก็บบันทึกการทบทวน' }).click()
  await page.getByRole('button', { name: 'ค้นหาทั้งระบบ', exact: true }).click()
  await page.getByRole('searchbox', { name: 'ค้นหาทั้งระบบ', exact: true }).fill('ทบทวนสัปดาห์')
  await expect(page.locator('.search-result')).toContainText('ทบทวนสัปดาห์')
  await page.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
  await page.getByRole('button', { name: 'สำรองข้อมูล', exact: true }).click()
  await settingsPart(dialog, 'เริ่มใหม่')
  await dialog.getByRole('button', { name: 'เริ่มพื้นที่ใหม่', exact: true }).click()
  await dialog.getByRole('button', { name: 'เก็บข้อมูลไว้', exact: true }).click()
  await settingsPart(dialog, 'ข้อมูล')
  await expect(dialog.getByText('1 บันทึก', { exact: true })).toBeVisible()
  await settingsPart(dialog, 'เริ่มใหม่')
  await dialog.getByRole('button', { name: 'เริ่มพื้นที่ใหม่', exact: true }).click()
  await dialog.getByRole('button', { name: 'ยืนยันล้างข้อมูลทั้งหมด', exact: true }).click()
  await dialog.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
  await page.reload()
  await expect(page.locator('.note-row')).toHaveCount(0)
})

test('all active pages fit all themes and all device widths', async ({ page }, testInfo) => {
  test.setTimeout(240000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.getByRole('button', { name: 'ลองข้อมูลตัวอย่าง', exact: true }).click()
  for (const theme of ['ivory', 'gold', 'aurora']) {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/?theme=' + theme + '#overview')
    for (const [width, height] of [
      [1440, 900],
      [1366, 768],
      [1280, 720],
      [980, 650],
      [844, 390],
      [390, 844],
      [320, 568],
    ]) {
      await page.setViewportSize({ width, height })
      for (const name of ['ภาพรวม', 'ปฏิทิน', 'งาน', 'เป้าหมาย', 'ออกกำลังกาย', 'อาหาร', 'สมุดบันทึก']) {
        await page.getByRole('button', { name: 'เปิดเมนูหลัก', exact: true }).click()
        const nav = page.getByRole('navigation', { name: 'เมนูหลัก', exact: true })
        await expect(nav).toBeInViewport()
        await nav.getByRole('button', { name: new RegExp('^' + name) }).click()
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        )
        await expect(page.getByRole('button', { name: 'เปิดเมนูหลัก', exact: true })).toBeInViewport()
        expect(
          await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight),
        ).toBe(true)
        const overflow = await page.locator('.page-content, .paged-items').evaluateAll((nodes) =>
          nodes
            .filter((node) => {
              const box = node.getBoundingClientRect()
              return box.width && box.height && node.scrollHeight > node.clientHeight + 2
            })
            .map((node) => ({
              className: node.className,
              scroll: node.scrollHeight,
              height: node.clientHeight,
            })),
        )
        expect(overflow, `${theme} ${width}x${height} ${name}`).toEqual([])
      }
      if (width === 390 || width === 1440) {
        await page.getByRole('button', { name: 'เปิดเมนูหลัก', exact: true }).click()
        await page
          .getByRole('navigation', { name: 'เมนูหลัก', exact: true })
          .getByRole('button', { name: /^ภาพรวม/ })
          .click()
        await page.screenshot({
          path: testInfo.outputPath('overview-' + theme + '-' + width + '.png'),
          fullPage: true,
        })
      }
    }
  }
  expect(errors).toEqual([])
})
