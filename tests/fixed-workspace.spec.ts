import { expect, test } from '@playwright/test'
import { fillField, showField } from './helpers'

test('dense overlapping calendar entries remain reachable in the day view', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-28T03:00:00Z') })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/#overview')
  await page.getByRole('button', { name: 'ลองข้อมูลตัวอย่าง', exact: true }).click()
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('life-os:data:v1')!)
    data.tasks = []
    data.events = Array.from({ length: 5 }, (_, index) => ({
      ...data.events[0],
      id: `overlap-${index}`,
      title: `นัดพร้อมกัน ${index + 1}`,
      date: '2026-11-28',
      startTime: '13:00',
      endTime: '14:00',
    }))
    localStorage.setItem('life-os:data:v1', JSON.stringify(data))
  })
  await page.goto('/#calendar')
  await page.reload()
  await expect(page.locator('.fixed-week-event')).toHaveCount(2)
  await page.getByRole('button', { name: /^ดูอีก 3 รายการ/ }).click()
  await expect(page.locator('.station-agenda-title strong')).toHaveCount(5)
  await expect(page.locator('.conflict-label')).toHaveCount(5)
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true)
})

test('all records remain reachable through pagination with no document scrolling', async ({
  page,
}) => {
  await page.goto('/#today')
  await page.getByRole('button', { name: 'ลองข้อมูลตัวอย่าง', exact: true }).click()
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('life-os:data:v1')!)
    data.tasks = Array.from({ length: 120 }, (_, index) => ({
      ...data.tasks[0],
      id: `many-${index}`,
      title: `งานที่ ${String(index + 1).padStart(3, '0')} สำหรับทดสอบรายการจำนวนมาก`,
      quadrant: 'do',
      dueDate: '',
      done: false,
    }))
    localStorage.setItem('life-os:data:v1', JSON.stringify(data))
  })
  await page.goto('/#tasks')
  await page.reload()
  await page.getByRole('button', { name: 'รายการ', exact: true }).click()
  const seen = new Set<string>()
  const next = page.locator('.station .paged-list .pager button').last()
  for (let index = 0; index < 120; index++) {
    for (const title of await page.locator('.task-title').allTextContents()) seen.add(title)
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(
      true,
    )
    if (!(await next.isEnabled())) break
    await next.click()
  }
  expect(seen.size).toBe(120)
  await page.setViewportSize({ width: 320, height: 568 })
  await expect(page.locator('.station .pager')).toBeInViewport()
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollHeight <= innerHeight &&
        document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
})

test('small-screen forms reveal required fields and preserve drafts across parts', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/#exercise')
  await page.getByRole('button', { name: 'บันทึกกิจกรรมแรก', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'บันทึกการออกกำลังกาย' })
  await dialog.getByRole('button', { name: 'เก็บไว้', exact: true }).click()
  await expect(dialog.getByLabel('ชื่อกิจกรรม', { exact: true })).toBeVisible()
  await fillField(dialog, 'ชื่อกิจกรรม', 'วิดพื้น')
  await fillField(dialog, 'จำนวนครั้งในแต่ละเซ็ต', '30, 30, 30')
  await fillField(dialog, 'บันทึกเพิ่มเติม', 'ค่าที่กรอกต้องยังอยู่เมื่อเปลี่ยนส่วนของฟอร์ม')
  await fillField(dialog, 'ระยะเวลา (นาที)', '45')
  await showField(dialog, dialog.getByLabel('บันทึกเพิ่มเติม', { exact: true }))
  await expect(dialog.getByLabel('บันทึกเพิ่มเติม', { exact: true })).toHaveValue(
    'ค่าที่กรอกต้องยังอยู่เมื่อเปลี่ยนส่วนของฟอร์ม',
  )
  expect(await dialog.evaluate((node) => node.scrollHeight <= node.clientHeight + 2)).toBe(true)
  expect(
    await dialog
      .locator('.form-page-content')
      .evaluate((node) => node.scrollHeight <= node.clientHeight + 2),
  ).toBe(true)
  await dialog.getByRole('button', { name: 'เก็บไว้', exact: true }).click()
  await page.reload()
  await expect(page.locator('.pushup-total > strong')).toContainText('90')
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true)
})
