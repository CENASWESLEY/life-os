import { test, expect } from '@playwright/test'
import { demoData } from '../src/lib/model'

test('goals show four cards in two rows, paginate without losing entries, and keep filters and editing usable', async ({
  page,
}, info) => {
  const data = demoData('2026-12-06')
  const template = data.goals[0]
  data.tasks = []
  data.notes = []
  data.goals = Array.from({ length: 12 }, (_, index) => ({
    ...template,
    id: `grid-${index}`,
    title: `เป้าหมาย ${index + 1}`,
    description: 'เดินหน้าไปทีละนิด พร้อมอ่านรายละเอียดและอัปเดตความคืบหน้า',
    current: index >= 7 ? template.target : 0,
  }))
  await page.goto('/#goals')
  await page.evaluate((data) => localStorage.setItem('life-os:data:v1', JSON.stringify(data)), data)
  await page.reload()
  const cards = page.locator('.goal-gallery-content .station-goal')
  for (const [width, height, theme] of [
    [1440, 900, 'gold'],
    [1280, 720, 'ivory'],
  ] as const) {
    await page.setViewportSize({ width, height })
    await page.goto(`/?theme=${theme}#goals`)
    await expect(cards).toHaveCount(4)
    const boxes = await cards.evaluateAll((nodes) =>
      nodes.map((node) => {
        const r = node.getBoundingClientRect()
        return { x: r.x, y: r.y, w: r.width, h: r.height }
      }),
    )
    expect(boxes[0].y).toBe(boxes[1].y)
    expect(boxes[2].y).toBeGreaterThan(boxes[0].y + boxes[0].h)
    expect(boxes[2].x).toBe(boxes[0].x)
    for (const card of await cards.all()) {
      await expect(card).toBeInViewport({ ratio: 1 })
      await expect(
        card.getByRole('button', { name: 'อัปเดตความคืบหน้า', exact: true }),
      ).toBeInViewport({ ratio: 1 })
    }
    await page.screenshot({ path: info.outputPath(`goals-${theme}-${width}.png`) })
    await page.getByRole('button', { name: 'เป้าหมาย หน้าถัดไป', exact: true }).click()
    await expect(cards).toHaveCount(3)
    await expect(cards.first()).toContainText('เป้าหมาย 5')
  }
  await page.getByRole('button', { name: 'ไปถึงแล้ว', exact: true }).click()
  await expect(cards).toHaveCount(4)
  await page.getByRole('button', { name: 'เป้าหมาย หน้าถัดไป', exact: true }).click()
  await expect(cards).toHaveCount(1)
  await cards.first().getByRole('button', { name: 'อัปเดตความคืบหน้า', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByRole('button', { name: 'ยกเลิก', exact: true }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: info.outputPath('goals-mobile.png') })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
