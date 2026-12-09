import { expect, test } from '@playwright/test'

test('overview totals use local completion dates and the same goal population as the average', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-11-29T03:00:00Z') })
  await page.goto('/?theme=aurora#overview')
  await page.getByRole('button', { name: 'ลองข้อมูลตัวอย่าง', exact: true }).click()
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('life-os:data:v1')!)
    data.tasks[0] = { ...data.tasks[0], done: true, completedAt: '2026-11-28T19:00:00.000Z' }
    data.goals[0].current = data.goals[0].target
    data.goals[1].current = 0
    localStorage.setItem('life-os:data:v1', JSON.stringify(data))
  })
  await page.reload()
  await expect(page.locator('.personal-scene-bottom > span')).toHaveText('1 งานเสร็จแล้ววันนี้')
  await expect(page.locator('.insight-mint > small')).toHaveText('1 กำลังทำ · 1 สำเร็จแล้ว')
  await expect(page.locator('.insight-mint .insight-tile-reading > strong')).toHaveText('50%')
})

test('short calendar events keep their title inside the visible event slot', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/#overview')
  await page.getByRole('button', { name: 'ลองข้อมูลตัวอย่าง', exact: true }).click()
  await page.goto('/#calendar')
  await page.getByRole('button', { name: /^06:00–11:59/ }).click()
  const event = page.locator('.fixed-week-event').filter({ hasText: 'คุยเรื่องโปรเจกต์ใหม่' })
  await expect(event).toBeVisible()
  const box = await event.boundingBox(),
    titleBox = await event.locator('span').boundingBox()
  expect(titleBox!.y).toBeGreaterThanOrEqual(box!.y)
  expect(titleBox!.y + titleBox!.height).toBeLessThanOrEqual(box!.y + box!.height)
  await expect(event.locator('span')).toHaveCSS('white-space', 'nowrap')
})

test('Aurora fills the viewport and persists as an additional theme without space decorations', async ({
  page,
}) => {
  await page.goto('/?theme=aurora#overview')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'aurora')
  await expect(page.locator('.space-wallpaper,.space-stars')).toHaveCount(0)
  expect(
    await page.locator('.workspace').evaluate((node) => ({
      radius: getComputedStyle(node).borderRadius,
      x: node.getBoundingClientRect().x,
      y: node.getBoundingClientRect().y,
      width: node.clientWidth,
      height: node.clientHeight,
    })),
  ).toEqual({ radius: '0px', x: 0, y: 0, width: 1280, height: 720 })
  await page.getByRole('button', { name: 'ลองข้อมูลตัวอย่าง', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'aurora')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'aurora')
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('life-os:data:v1')!).tasks.length),
  ).toBe(6)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(
    await page
      .locator('.ambient-ribbon')
      .first()
      .evaluate((node) => getComputedStyle(node).animationName),
  ).toBe('none')
})

test('retired today and library routes safely open overview', async ({ page }) => {
  for (const route of ['today', 'library']) {
    await page.goto('/#' + route)
    await expect(page.locator('.app-shell')).toHaveAttribute('data-page', 'overview')
    await expect(page.locator('.fullpage-nav')).not.toContainText('คลัง')
  }
})
