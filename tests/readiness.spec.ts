import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { emptyData, newTask } from '../src/lib/model'
import type { LifeData } from '../src/lib/model'
import { newAnnualReview } from '../src/lib/annual-review'
import { fillField, settingsPart } from './helpers'

const today = '2026-12-31'
const createdAt = '2026-12-31T03:00:00.000Z'

async function seed(page: Page, data = emptyData(), route = 'overview') {
  await page.goto(`/#${route}`)
  await page.evaluate((data) => localStorage.setItem('life-os:data:v1', JSON.stringify(data)), data)
  await page.reload()
}

async function changeFromAnotherTab(page: Page, collection: keyof LifeData, remove = false) {
  await page.evaluate(
    ({ collection, remove }) => {
      const key = 'life-os:data:v1'
      const data = JSON.parse(localStorage.getItem(key)!)
      if (remove) data[collection] = []
      else
        Object.assign(data[collection][0], {
          title: 'New remote title',
          activity: 'New remote activity',
        })
      const newValue = JSON.stringify(data)
      localStorage.setItem(key, newValue)
      window.dispatchEvent(new StorageEvent('storage', { key, newValue }))
    },
    { collection, remove },
  )
}

for (const route of ['food', 'exercise'] as const) {
  test(`${route} follows the local day across New Year, while a historical selection stays pinned`, async ({
    page,
  }) => {
    await page.clock.install({ time: new Date('2026-12-31T16:59:40Z') })
    await seed(page, emptyData(), route)
    await page.clock.runFor(21000)
    const date = page.getByLabel('วันที่บันทึก', { exact: true })
    await expect(date).toHaveValue('2027-01-01')
    await page
      .getByRole('button', { name: route === 'food' ? 'บันทึกอาหาร' : 'บันทึกกิจกรรม', exact: true })
      .click()
    const dialog = page.getByRole('dialog')
    await expect(
      dialog.getByLabel(route === 'food' ? 'วันที่รับประทาน' : 'วันที่ออกกำลังกาย', { exact: true }),
    ).toHaveValue('2027-01-01')
    await dialog.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
    await date.fill('2026-12-30')
    await page.clock.setSystemTime(new Date('2027-01-01T17:01:00Z'))
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await expect(date).toHaveValue('2026-12-30')
    await page.getByRole('button', { name: 'วันนี้', exact: true }).click()
    await expect(date).toHaveValue('2027-01-02')
  })
}

test('journal retains the previous day draft when the local day rolls into a new year', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-12-31T16:59:40Z') })
  await seed(page, emptyData(), 'journal')
  const body = page.getByLabel('บันทึกประจำวัน', { exact: true })
  await body.fill('Unfinished New Year Eve draft')
  await page.clock.runFor(21000)
  await expect(body).toHaveValue('')
  await body.fill('First day of 2027')
  await page.getByRole('button', { name: 'บันทึกลงสมุด', exact: true }).click()
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('life-os:data:v1')!).journal[0].date),
  ).toBe('2027-01-01')
  await page.getByRole('button', { name: 'ช่วงก่อนหน้า', exact: true }).click()
  await expect(body).toHaveValue('Unfinished New Year Eve draft')
})

const records = [
  { kind: 'task', collection: 'tasks', label: 'สิ่งที่ต้องทำ' },
  { kind: 'event', collection: 'events', label: 'ชื่อนัดหมาย' },
  { kind: 'goal', collection: 'goals', label: 'สิ่งที่อยากไปให้ถึง' },
  { kind: 'note', collection: 'notes', label: 'ชื่อบันทึก' },
  { kind: 'meal', collection: 'meals', label: 'ชื่ออาหาร' },
  { kind: 'workout', collection: 'workouts', label: 'ชื่อกิจกรรม' },
] as const

function recordData() {
  const data = emptyData()
  data.tasks = [{ ...newTask(), id: 'ready-task', title: 'Review task', quadrant: 'do' }]
  data.events = [
    {
      id: 'ready-event',
      title: 'Review event',
      date: today,
      startTime: '10:00',
      endTime: '11:00',
      description: '',
      area: 'งาน',
      createdAt,
    },
  ]
  data.goals = [
    {
      id: 'ready-goal',
      title: 'Review goal',
      description: '',
      area: 'สุขภาพ',
      target: 10,
      current: 1,
      unit: 'ครั้ง',
      deadline: '',
      weeklyMinutes: 0,
      createdAt,
    },
  ]
  data.notes = [
    {
      id: 'ready-note',
      title: 'Review note',
      body: '',
      kind: 'note',
      area: 'งาน',
      goalId: '',
      updatedAt: createdAt,
    },
  ]
  data.meals = [
    {
      id: 'ready-meal',
      title: 'Review meal',
      date: today,
      mealType: 'lunch',
      time: '',
      photoId: '',
      calories: null,
      notes: '',
      createdAt,
    },
  ]
  data.workouts = [
    {
      id: 'ready-workout',
      activity: 'Review workout',
      date: today,
      duration: 0,
      sets: [30],
      weight: null,
      met: null,
      time: '',
      notes: '',
      createdAt,
    },
  ]
  return data
}

async function openRecord(page: Page, record: (typeof records)[number]) {
  if (record.kind === 'meal' || record.kind === 'workout') {
    await page.goto(`/#${record.kind === 'meal' ? 'food' : 'exercise'}`)
    await page
      .locator('.journal-record')
      .filter({ hasText: `Review ${record.kind}` })
      .click()
  } else {
    await page.getByRole('button', { name: 'ค้นหาทั้งระบบ', exact: true }).click()
    await page.getByRole('searchbox', { name: 'ค้นหาทั้งระบบ' }).fill(`Review ${record.kind}`)
    await page
      .locator('.search-result')
      .filter({ hasText: `Review ${record.kind}` })
      .click()
  }
}

for (const record of records) {
  test(`stale ${record.kind} edits cannot overwrite another device's record and require an explicit reload`, async ({
    page,
  }) => {
    await page.clock.install({ time: new Date(createdAt) })
    await seed(page, recordData())
    await openRecord(page, record)
    const dialog = page.getByRole('dialog')
    const field = dialog.getByLabel(record.label, { exact: true })
    await field.fill('My unsaved draft')
    await changeFromAnotherTab(page, record.collection)
    await expect(dialog.locator('.editor-change-notice')).toBeVisible()
    await dialog.getByRole('button', { name: 'บันทึก', exact: true }).click()
    await expect(dialog).toBeVisible()
    await expect(field).toHaveValue('My unsaved draft')
    const saved = await page.evaluate(
      (collection) => JSON.parse(localStorage.getItem('life-os:data:v1')!)[collection][0],
      record.collection,
    )
    expect(record.kind === 'workout' ? saved.activity : saved.title).toBe(
      record.kind === 'workout' ? 'New remote activity' : 'New remote title',
    )
    await dialog.getByRole('button', { name: 'เปิดรายการล่าสุด', exact: true }).click()
    await expect(field).toHaveValue(
      record.kind === 'workout' ? 'New remote activity' : 'New remote title',
    )
    await field.fill('Reviewed latest record')
    await dialog.getByRole('button', { name: 'บันทึก', exact: true }).click()
    await expect(dialog).toHaveCount(0)
    const latest = await page.evaluate(
      (collection) => JSON.parse(localStorage.getItem('life-os:data:v1')!)[collection][0],
      record.collection,
    )
    expect(record.kind === 'workout' ? latest.activity : latest.title).toBe(
      'Reviewed latest record',
    )
  })
}

test('stale deletion and a remotely deleted record cannot discard or resurrect newer data', async ({
  page,
}) => {
  await page.clock.install({ time: new Date(createdAt) })
  await seed(page, recordData())
  await openRecord(page, records[0])
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'ลบรายการ', exact: true }).click()
  await changeFromAnotherTab(page, 'tasks')
  await dialog.getByRole('button', { name: 'ลบรายการนี้', exact: true }).click()
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('life-os:data:v1')!).tasks[0].title),
  ).toBe('New remote title')
  await changeFromAnotherTab(page, 'tasks', true)
  await dialog.locator('button[type="submit"]').click()
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('life-os:data:v1')!).tasks),
  ).toEqual([])
  await dialog.getByRole('button', { name: 'เปิดรายการล่าสุด', exact: true }).click()
  await expect(dialog).toHaveCount(0)
})

test('annual-review-only data is not mistaken for an empty workspace', async ({ page }) => {
  await page.clock.install({ time: new Date(createdAt) })
  const data = emptyData()
  data.annualReviews = [{ ...newAnnualReview(2027), reflection: 'My first yearly plan' }]
  await seed(page, data)
  await expect(page.getByRole('button', { name: 'จดสิ่งที่นึกได้', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'ลองข้อมูลตัวอย่าง', exact: true })).toHaveCount(0)
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem('life-os:data:v1')!).annualReviews[0].reflection,
    ),
  ).toBe('My first yearly plan')
})

test('a focused goal field stays visible and retains its value when form pages reflow', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await seed(page, recordData())
  await openRecord(page, records[2])
  const dialog = page.getByRole('dialog')
  await fillField(dialog, 'ทำได้แล้ว', '4')
  const field = dialog.getByLabel('ทำได้แล้ว', { exact: true })
  await expect(field).toBeFocused()
  await page.setViewportSize({ width: 390, height: 568 })
  await expect(field).toBeVisible()
  await expect(field).toBeFocused()
  await expect(field).toHaveValue('4')
  await dialog.getByRole('button', { name: 'บันทึก', exact: true }).click()
  await expect(dialog).toHaveCount(0)
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem('life-os:data:v1')!).goals[0].current,
    ),
  ).toBe(4)
})

test('closing settings during an asynchronous photo import cancels the dataset replacement', async ({
  page,
}) => {
  await seed(page, recordData())
  const photo = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 2
    return canvas.toDataURL('image/png')
  })
  const incoming = emptyData()
  incoming.meals = [{ ...recordData().meals[0], id: 'imported-meal', photoId: 'imported-photo' }]
  await page.getByRole('button', { name: 'สำรองข้อมูล', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await settingsPart(dialog, 'นำเข้า')
  await dialog.getByLabel('เลือกไฟล์สำรอง Life OS', { exact: true }).setInputFiles({
    name: 'import-with-photo.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({ ...incoming, photos: [{ id: 'imported-photo', data: photo }] }),
    ),
  })
  await page.evaluate(() => {
    const original = window.createImageBitmap
    window.createImageBitmap = async (...args: Parameters<typeof createImageBitmap>) => {
      const bitmap = await original(...args)
      await new Promise<void>((resolve) =>
        Object.assign(window, { finishReadinessImport: resolve }),
      )
      return bitmap
    }
  })
  await dialog.getByRole('button', { name: 'ยืนยันแทนที่ข้อมูล', exact: true }).click()
  await page.waitForFunction(() => 'finishReadinessImport' in window)
  await dialog.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
  await page.evaluate(() =>
    (window as unknown as { finishReadinessImport: () => void }).finishReadinessImport(),
  )
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const { getLocalPhoto } = await import('../src/lib/photos')
        return Boolean(await getLocalPhoto('imported-photo'))
      }),
    )
    .toBe(true)
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('life-os:data:v1')!).tasks[0].id),
  ).toBe('ready-task')
  await page.reload()
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('life-os:data:v1')!).meals[0].id),
  ).toBe('ready-meal')
})
