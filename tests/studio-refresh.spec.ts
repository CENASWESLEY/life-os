import { test, expect } from '@playwright/test'
import { emptyData } from '../src/lib/model'

test('active navigation is framed in gold and removed screens and controls stay retired', async ({
  page,
}) => {
  await page.goto('/#overview')
  const legacy = emptyData()
  legacy.preferences.wallpaperMode = 'royal'
  await page.evaluate(
    (data) => localStorage.setItem('life-os:data:v1', JSON.stringify(data)),
    legacy,
  )
  await page.reload()
  const nav = page.getByRole('navigation', { name: 'พื้นที่หลัก' })
  await expect(nav.getByRole('button')).toHaveCount(7)
  await expect(nav.getByRole('button', { name: 'วันนี้', exact: true })).toHaveCount(0)
  await expect(nav.getByRole('button', { name: 'คลัง', exact: true })).toHaveCount(0)
  await expect(
    page.locator('.motion-toggle,.aurora-toggle,.app-footer,.wallpaper-mode-toggle,.royal-scene'),
  ).toHaveCount(0)
  await expect(nav.locator('[aria-current="page"]')).toHaveCSS('color', 'rgb(22, 18, 13)')
  await expect(nav.locator('[aria-current="page"]')).toHaveCSS(
    'background-color',
    'rgb(230, 196, 124)',
  )
  await expect(page.locator('.overview-identity-art')).toHaveAttribute('src', /images\/zodiac\//)
  const images = await page
    .locator('img:not(.profile-avatar-photo img)')
    .evaluateAll((nodes) => nodes.map((n) => (n as HTMLImageElement).src))
  expect(images.filter((src) => /SaveClip|S__160|supavit\.jpg/.test(src))).toEqual([])
})

test('journal wallpaper follows the selected month and calendar months have real space', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/#journal')
  await page.getByLabel('วันที่บันทึก', { exact: true }).fill('2026-08-06')
  await expect
    .poll(() =>
      page.locator('.ambient-photo').evaluate((node) => getComputedStyle(node).backgroundImage),
    )
    .toContain('leo.webp')
  await page.getByLabel('วันที่บันทึก', { exact: true }).fill('2026-12-06')
  await expect
    .poll(() =>
      page.locator('.ambient-photo').evaluate((node) => getComputedStyle(node).backgroundImage),
    )
    .toContain('sagittarius.webp')
  await page.goto('/#calendar')
  await page.getByRole('button', { name: 'ปี', exact: true }).click()
  await expect(page.locator('.fixed-year-month')).toHaveCount(12)
  const months = page.locator('.fixed-year-month')
  const first = await months.nth(0).boundingBox(),
    second = await months.nth(1).boundingBox()
  expect(second!.x - first!.x - first!.width).toBeGreaterThanOrEqual(15)
  for (const month of await months.all()) await expect(month).toBeInViewport({ ratio: 1 })
  expect(
    await page
      .locator('.calendar-rail')
      .evaluate((node) => getComputedStyle(node, '::before').backgroundImage),
  ).toContain('studio/calendar.webp')
})

test('overview goals use two royal textiles and mobile matrix shows four readable categories', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/#overview')
  await page.getByRole('button', { name: 'ลองข้อมูลตัวอย่าง', exact: true }).click()
  await expect(page.locator('.studio-goal-art')).toHaveCount(2)
  await expect(page.locator('.studio-goal-art').nth(0)).toHaveAttribute('src', /brocade-emerald/)
  await expect(page.locator('.studio-goal-art').nth(1)).toHaveAttribute('src', /brocade-sapphire/)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#tasks')
  await expect(page.locator('.matrix-illustrated')).toHaveCount(4)
  await expect(page.getByRole('combobox', { name: 'กลุ่ม Eisenhower' })).toHaveCount(0)
  for (const card of await page.locator('.matrix-illustrated').all())
    await expect(card).toBeInViewport({ ratio: 1 })
})
