import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { emptyData, newTask } from '../src/lib/model'

async function seed(page: Page) {
  await page.clock.install({ time: new Date('2026-12-07T03:00:00Z') })
  const data = emptyData()
  const base = { ...newTask(), recurrence: 'none' as const, quadrant: 'do' as const }
  data.tasks = [
    {
      ...base,
      id: 'today',
      title: 'ปิดงานวันนี้',
      done: true,
      completedAt: '2026-12-07T00:15:00Z',
      createdAt: '2026-01-01T03:00:00Z',
    },
    {
      ...base,
      id: 'previous',
      title: 'ปิดเมื่อวาน',
      done: true,
      completedAt: '2026-12-06T16:59:00Z',
      createdAt: '2026-12-01T03:00:00Z',
    },
    {
      ...base,
      id: 'planned',
      title: 'งานสำหรับวันนี้',
      plannedDate: '2026-12-07',
      createdAt: '2026-12-01T03:00:00Z',
    },
    {
      ...base,
      id: 'last-year',
      title: 'งานจากปีก่อน',
      done: true,
      completedAt: '2026-11-30T18:30:00Z',
      createdAt: '2025-01-01T03:00:00Z',
    },
    {
      ...base,
      id: 'legacy',
      title: 'งานเก่าไม่ระบุวัน',
      done: true,
      completedAt: '',
      createdAt: '2025-01-01T03:00:00Z',
    },
  ]
  await page.goto('/#tasks')
  await page.evaluate((data) => localStorage.setItem('life-os:data:v1', JSON.stringify(data)), data)
  await page.reload()
}

test('today card tracks actual closures and reopens across reloads', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await seed(page)
  const today = page.getByRole('complementary', { name: 'งานของวันนี้' })
  await expect(today.locator('.task-today-title')).toHaveText('ปิดงานวันนี้')
  await expect(today).toContainText('07:15')
  await expect(today).not.toContainText('ปิดเมื่อวาน')
  const matrix = page.locator('.task-priority-grid')
  await matrix.getByRole('checkbox', { name: 'ทำ งานสำหรับวันนี้ เสร็จ', exact: true }).click()
  await expect(today.locator('.task-today-title')).toHaveCount(2)
  await page.reload()
  await expect(today.locator('.task-today-title')).toHaveCount(2)
  await page.getByRole('combobox', { name: 'กรองงาน', exact: true }).selectOption('done')
  const completed = matrix.getByRole('checkbox', { name: 'ทำ งานสำหรับวันนี้ เสร็จ', exact: true })
  for (let index = 0; index < 5 && !(await completed.count()); index++) {
    await matrix.locator('.matrix-animal-do .pager button').last().click()
  }
  await completed.click()
  await expect(today.locator('.task-today-title')).toHaveText('ปิดงานวันนี้')
  await today.getByRole('button', { name: 'รอทำ', exact: true }).click()
  await expect(today.locator('.task-today-title')).toHaveText('งานสำหรับวันนี้')
  await today.getByRole('button', { name: 'ย้อนดูเดือนและปี' }).click()
  await expect(page.getByLabel('วันที่อ้างอิงงานย้อนหลัง')).toHaveValue('completed')
  await expect(page.locator('.task-history .task-title')).toHaveCount(3)
})

test('monthly and annual review distinguish creation from completion and retain undated closures', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await seed(page)
  await page.getByRole('button', { name: 'รายการ', exact: true }).click()
  await expect(page.locator('.task-history .task-title')).toHaveText(['งานสำหรับวันนี้', 'ปิดเมื่อวาน'])
  await page.getByLabel('สถานะงานย้อนหลัง').selectOption('open')
  await expect(page.locator('.task-history .task-title')).toHaveText('งานสำหรับวันนี้')
  await page.getByLabel('วันที่อ้างอิงงานย้อนหลัง').selectOption('completed')
  await expect(page.locator('.task-history .task-title')).toHaveCount(3)
  await page.getByLabel('ค้นหางานย้อนหลัง').fill('งานจากปีก่อน')
  await expect(page.locator('.task-history .task-title')).toHaveText('งานจากปีก่อน')
  await expect(page.locator('.task-history-copy')).toContainText('1 ธ.ค.')
  await page.getByLabel('ค้นหางานย้อนหลัง').fill('')
  await page.getByRole('button', { name: 'รายปี', exact: true }).click()
  await expect(page.getByLabel('ปีที่ทบทวน')).toHaveValue('2026')
  await page.getByRole('button', { name: 'ธันวาคม · ปิด 3 งาน', exact: true }).click()
  await expect(page.getByLabel('เดือนที่ทบทวน')).toHaveValue('2026-12')
  await page.getByLabel('เดือนที่ทบทวน').fill('2026-11')
  await expect(page.locator('.task-history .task-title')).toHaveCount(0)
  await page.getByLabel('วันที่อ้างอิงงานย้อนหลัง').selectOption('undated')
  await expect(page.locator('.task-history .task-title')).toHaveText('งานเก่าไม่ระบุวัน')
  await expect(page.locator('.task-history-scope')).toContainText('ไม่ผูกกับเดือนหรือปีที่เลือก')
})

test('mobile keeps four priorities together and switches to today without document overflow', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await seed(page)
  await expect(page.locator('.matrix-illustrated')).toHaveCount(4)
  for (const card of await page.locator('.matrix-illustrated').all())
    await expect(card).toBeInViewport({ ratio: 1 })
  await page.getByRole('button', { name: 'วันนี้เสร็จ 1', exact: true }).click()
  await expect(page.locator('.task-today-title')).toHaveText('ปิดงานวันนี้')
  await expect(page.locator('.task-priority-grid')).toBeHidden()
  await page.getByRole('button', { name: 'ย้อนดูเดือนและปี' }).click()
  for (const size of [
    { width: 320, height: 568 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(size)
    await expect(page.locator('.task-history .pager')).toBeInViewport({ ratio: 1 })
    await expect(page.locator('.task-history-row').first()).toBeInViewport({ ratio: 1 })
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollHeight <= innerHeight &&
          document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true)
  }
})
