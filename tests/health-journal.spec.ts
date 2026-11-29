import { expect, test } from '@playwright/test'
import { fillField, showField } from './helpers'

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-28T03:00:00Z') })
  await page.goto('/#overview')
  await page.getByRole('button', { name: 'ลองข้อมูลตัวอย่าง', exact: true }).click()
})

test('food clock uses actual times and calendars drill from year to month to day', async ({
  page,
}) => {
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('life-os:data:v1')!)
    const base = {
      date: '2026-11-28',
      calories: null,
      notes: '',
      photoId: '',
      createdAt: '2026-11-28T03:00:00.000Z',
    }
    data.meals = [
      { ...base, id: 'm1', title: 'ข้าวไข่เจียว', mealType: 'lunch', time: '12:30', calories: 450 },
      { ...base, id: 'm2', title: 'ไข่ต้ม', mealType: 'breakfast', time: '08:00', calories: 150 },
      { ...base, id: 'm3', title: 'ผลไม้', mealType: 'snack', time: '' },
      { ...base, id: 'm4', title: 'ข้าวไข่เจียว', mealType: 'lunch', time: '', date: '2026-11-27' },
      { ...base, id: 'm5', title: 'สลัด', mealType: 'dinner', time: '18:00', date: '2026-10-01' },
    ]
    localStorage.setItem('life-os:data:v1', JSON.stringify(data))
  })
  await page.goto('/#food')
  await page.reload()
  await expect(page.locator('.meal-clock-point')).toHaveCount(2)
  await expect(page.locator('.meal-clock')).toContainText('ยังไม่ระบุเวลา 1 รายการ')
  await expect(page.locator('.journal-data-note')).toContainText('2/3')
  await expect(page.locator('.journal-ranking').first().locator('li').first()).toContainText(
    'ข้าวไข่เจียว',
  )
  await expect(page.locator('.journal-ranking').first().locator('li').first()).toContainText(
    '2 ครั้ง',
  )
  const headerY = await page
    .locator('.app-header')
    .evaluate((node) => node.getBoundingClientRect().y)
  await page.locator('.orbit-breakfast .orbit-meal-content').click()
  await expect(page.locator('.journal-record')).toHaveCount(1)
  expect(await page.locator('.app-header').evaluate((node) => node.getBoundingClientRect().y)).toBe(
    headerY,
  )
  await page.getByRole('button', { name: 'ทุกมื้อ', exact: true }).click()
  await page.getByRole('button', { name: 'ข้าวไข่เจียว เวลา 12:30', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'บันทึกอาหาร', exact: true })
  await fillField(dialog, 'เวลาที่รับประทาน', '13:15')
  await dialog.getByRole('button', { name: 'บันทึก', exact: true }).click()
  await expect(
    page.getByRole('button', { name: 'ข้าวไข่เจียว เวลา 13:15', exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'รายปี', exact: true }).click()
  await expect(page.locator('.health-calendar-month')).toHaveCount(12)
  await page.getByRole('button', { name: 'เปิดเดือนตุลาคม 2026', exact: true }).click()
  await expect(page.locator('.health-calendar-month')).toHaveCount(1)
  await page.getByRole('button', { name: '1 ตุลาคม 2026 1 รายการ', exact: true }).click()
  await expect(page.locator('.journal-record-list')).toContainText('สลัด')
  await expect(page.locator('.meal-clock-point')).toHaveCount(1)
  await page.getByRole('button', { name: 'บันทึกอาหาร', exact: true }).click()
  await showField(dialog, dialog.getByLabel('วันที่รับประทาน', { exact: true }))
  await expect(dialog.getByLabel('วันที่รับประทาน', { exact: true })).toHaveValue('2026-10-01')
})

test('exercise calendars preserve legacy records and show exact monthly and yearly repetition totals', async ({
  page,
}) => {
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('life-os:data:v1')!)
    const base = {
      notes: '',
      createdAt: '2026-11-28T03:00:00.000Z',
      weight: null,
      met: null,
      duration: 0,
      time: '',
    }
    data.workouts = [
      { ...base, id: 'w1', activity: 'วิดพื้น', date: '2026-11-28', sets: [30, 30, 30, 30] },
      { ...base, id: 'w2', activity: 'วิดพื้น', date: '2026-11-27', sets: [30, 30] },
      {
        id: 'legacy',
        activity: 'walk',
        date: '2026-10-01',
        duration: 30,
        weight: 70,
        met: 3.8,
        notes: 'ข้อมูลเดิม',
        createdAt: base.createdAt,
      },
    ]
    localStorage.setItem('life-os:data:v1', JSON.stringify(data))
  })
  await page.goto('/#exercise')
  await page.reload()
  await expect(page.locator('.pushup-total > strong')).toContainText('120')
  await page.getByRole('button', { name: 'รายเดือน', exact: true }).click()
  await expect(page.locator('.journal-metrics')).toContainText('180')
  await page.getByRole('button', { name: 'รายปี', exact: true }).click()
  await expect(page.locator('.journal-metrics')).toContainText('180')
  await expect(page.locator('.health-calendar-month')).toHaveCount(12)
  await page.getByRole('button', { name: 'เปิดเดือนตุลาคม 2026', exact: true }).click()
  await page.getByRole('button', { name: '1 ตุลาคม 2026 1 รายการ', exact: true }).click()
  await expect(page.locator('.workout-row')).toContainText('เดินปานกลาง')
  await page.locator('.workout-row').click()
  const dialog = page.getByRole('dialog', { name: 'บันทึกการออกกำลังกาย' })
  await fillField(dialog, 'บันทึกเพิ่มเติม', 'ข้อมูลเดิมแก้ได้')
  await dialog.getByRole('button', { name: 'บันทึก', exact: true }).click()
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem('life-os:data:v1')!).workouts.find(
        (item: { id: string }) => item.id === 'legacy',
      ),
    ),
  ).toMatchObject({ duration: 30, met: 3.8, weight: 70, sets: [], time: '', notes: 'ข้อมูลเดิมแก้ได้' })
})

test('long meal history scrolls inside the page and reveals all records on a small screen', async ({
  page,
}) => {
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('life-os:data:v1')!)
    data.meals = Array.from({ length: 65 }, (_, index) => ({
      id: `meal-${index}`,
      title: `อาหาร ${index + 1}`,
      date: '2026-11-28',
      time: '',
      mealType: 'lunch',
      calories: null,
      notes: 'รายละเอียดอาหารที่จดเอง',
      photoId: '',
      createdAt: '2026-11-28T03:00:00.000Z',
    }))
    localStorage.setItem('life-os:data:v1', JSON.stringify(data))
  })
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/#food')
  await page.reload()
  await expect(page.locator('.journal-record')).toHaveCount(40)
  await page.getByRole('button', { name: /แสดงเพิ่มอีก 25 รายการ/ }).click()
  await expect(page.locator('.journal-record')).toHaveCount(65)
  await page.locator('.journal-record').last().scrollIntoViewIfNeeded()
  const sizes = await page.locator('.health-scroll').evaluate((node) => ({
    scroll: node.scrollTop,
    height: document.documentElement.scrollHeight,
    width: document.documentElement.scrollWidth,
    viewportHeight: innerHeight,
    viewportWidth: innerWidth,
  }))
  expect(sizes.scroll).toBeGreaterThan(0)
  expect(sizes.height).toBe(sizes.viewportHeight)
  expect(sizes.width).toBe(sizes.viewportWidth)
})
