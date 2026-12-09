import { test, expect } from '@playwright/test'
import { demoData } from '../src/lib/model'
import { settingsPart } from './helpers'

test('monthly overview calendar occupies both rows, selects dates, and opens their actual entries', async ({
  page,
}, info) => {
  await page.clock.install({ time: new Date('2026-12-07T03:00:00Z') })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/#overview')
  const data = demoData('2026-12-07')
  data.tasks = [
    {
      ...data.tasks[0],
      plannedDate: '2026-12-15',
      startTime: '',
      done: false,
      title: 'งานที่ไม่มีเวลา',
      quadrant: 'do',
      dueDate: '2026-12-01',
    },
  ]
  data.events = [
    {
      id: 'monthly-meeting',
      title: 'นัดหมายที่เลือก',
      date: '2026-12-15',
      startTime: '14:30',
      endTime: '15:00',
      description: '',
      area: 'งาน',
      createdAt: '2026-12-07T03:00:00.000Z',
    },
  ]
  data.meals = [
    {
      id: 'breakfast',
      date: '2026-12-07',
      title: 'ไข่กับขนมปัง',
      mealType: 'breakfast',
      time: '09:00',
      calories: 500,
      photoId: '',
      notes: '',
      createdAt: '2026-12-07T02:00:00.000Z',
    },
    {
      id: 'lunch',
      date: '2026-12-07',
      title: 'อาหารที่ยังไม่ระบุแคลอรี',
      mealType: 'lunch',
      time: '12:00',
      calories: null,
      photoId: '',
      notes: '',
      createdAt: '2026-12-07T03:00:00.000Z',
    },
  ]
  data.workouts = [
    {
      id: 'strength',
      date: '2026-12-07',
      activity: 'Bench Press',
      sets: [12, 10, 8],
      loadKg: 20,
      time: '08:00',
      duration: 0,
      weight: null,
      met: null,
      notes: '',
      createdAt: '2026-12-07T01:00:00.000Z',
    },
  ]
  await page.evaluate((data) => localStorage.setItem('life-os:data:v1', JSON.stringify(data)), data)
  await page.reload()
  await expect(page.locator('.insight-tile')).toHaveCount(4)
  await expect(page.locator('.insight-peach > small')).toHaveText('1 เลยกำหนด · 1 สำคัญเร่งด่วน')
  await expect(page.locator('.insight-rose > small')).toHaveText('500 kcal ที่ระบุ · ยังไม่ระบุ 1 รายการ')
  await expect(page.locator('.insight-lilac > small')).toHaveText('3 เซ็ต · 30 ครั้งในสัปดาห์นี้')
  await expect(page.locator('.insight-cluster')).not.toContainText('สมุดบันทึกชีวิต')
  const calendar = page.getByRole('region', { name: 'ปฏิทินรายเดือนในภาพรวม' })
  const box = await calendar.boundingBox(),
    first = await page.locator('.insight-tile').first().boundingBox()
  expect(box!.height).toBeGreaterThan(first!.height * 1.9)
  await calendar.getByRole('button', { name: '15 ธันวาคม 2026 · 2 กำหนดการ', exact: true }).click()
  await calendar.getByRole('button', { name: '14:30 นัดหมายที่เลือก', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('นัดหมาย')
  await page.getByRole('button', { name: 'ยกเลิก', exact: true }).click()
  await page
    .locator('img')
    .evaluateAll((nodes) =>
      Promise.all(
        nodes
          .filter((node) => node.getBoundingClientRect().width > 0)
          .map((node) => (node as HTMLImageElement).decode().catch(() => {})),
      ),
    )
  await page.screenshot({ path: info.outputPath('overview-calendar-desktop.png') })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'ปฏิทินเดือนนี้', exact: true }).click()
  await expect(calendar).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: info.outputPath('overview-calendar-mobile.png') })
  await page.getByRole('button', { name: 'สรุป 4 หมวด', exact: true }).click()
  for (const card of await page.locator('.insight-tile').all())
    await expect(card).toBeInViewport({ ratio: 1 })
})

test('five main images rotate every ten seconds, pause, preserve drag/zoom, and travel in a backup', async ({
  page,
}, info) => {
  await page.clock.install({ time: new Date('2026-12-07T03:00:00Z') })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/#overview')
  await page.getByRole('button', { name: 'สำรองข้อมูล', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await settingsPart(dialog, 'ภาพพื้นหลัง')
  const pictures = [
    'public/images/supavit.jpg',
    'public/images/studio/calendar.webp',
    'public/images/studio/brocade-emerald.webp',
    'public/images/studio/brocade-sapphire.webp',
    'public/images/moods/steak.jpg',
  ]
  await dialog.getByLabel('เพิ่มภาพหลักหลายรูป', { exact: true }).setInputFiles(pictures)
  await expect(dialog.locator('.slideshow-upload-bar')).toContainText('5 / 5 รูป')
  await dialog.getByRole('button', { name: 'ภาพหลัก · รูปที่ 1', exact: true }).click()
  const zoom = dialog.getByLabel('ซูมภาพพื้นหลัง', { exact: true })
  await zoom.fill('2')
  const canvas = dialog.getByRole('group', { name: 'จัดจุดโฟกัสภาพ ลากหรือใช้ปุ่มลูกศร' })
  await canvas.scrollIntoViewIfNeeded()
  const bounds = await canvas.boundingBox()
  await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y + bounds!.height / 2)
  await page.mouse.down()
  await page.mouse.move(bounds!.x + bounds!.width / 2 + 45, bounds!.y + bounds!.height / 2 - 30, {
    steps: 8,
  })
  await page.mouse.up()
  await dialog.getByRole('button', { name: 'บันทึกภาพพื้นหลัง', exact: true }).click()
  await expect(dialog.getByRole('status')).toContainText('บันทึกภาพพื้นหลังแล้ว')
  const frame = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem('life-os:data:v1')!).preferences.backgroundFrames[
        'overview-identity'
      ],
  )
  expect(frame.zoom).toBe(2)
  expect(frame.x).toBeLessThan(50)
  expect(frame.y).toBeGreaterThan(50)
  await page.screenshot({ path: info.outputPath('image-editor-desktop.png') })
  await dialog.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
  await page.reload()
  await expect(page.locator('.hero-slide')).toHaveCount(5)
  await expect(page.locator('.hero-slide').first().locator('img')).toHaveCSS('scale', '2')
  const active = page.locator('.hero-slide-controls [aria-pressed="true"]')
  await page.getByRole('button', { name: 'แสดงภาพหลัก 1', exact: true }).click()
  await page.clock.fastForward(10000)
  await expect(page.getByRole('button', { name: 'แสดงภาพหลัก 2', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.getByRole('button', { name: 'หยุดภาพหลักชั่วคราว', exact: true }).click()
  await page.clock.fastForward(30000)
  await expect(page.getByRole('button', { name: 'แสดงภาพหลัก 2', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.getByRole('button', { name: 'แสดงภาพหลัก 5', exact: true }).click()
  await page.getByRole('button', { name: 'เล่นภาพหลักต่อ', exact: true }).click()
  await page.clock.fastForward(10000)
  await expect(page.getByRole('button', { name: 'แสดงภาพหลัก 1', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.getByRole('button', { name: 'สำรองข้อมูล', exact: true }).click()
  await settingsPart(page.getByRole('dialog'), 'สำรอง')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'ส่งออกข้อมูล', exact: true }).click()
  const { readFile } = await import('node:fs/promises')
  const backup = JSON.parse(await readFile((await (await download).path())!, 'utf8'))
  expect(backup.photos).toHaveLength(5)
  expect(backup.preferences.backgroundFrames['overview-identity']).toEqual(frame)
  expect(await active.count()).toBeGreaterThan(0)
})
