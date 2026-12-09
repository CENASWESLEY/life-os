import { test, expect } from '@playwright/test'

test('twelve distinct zodiac covers load, open the corresponding month, and preserve the global theme', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/?theme=aurora#journal')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'aurora')
  await expect(page.locator('html')).toHaveAttribute('data-page', 'journal')
  await page.getByLabel('วันที่บันทึก', { exact: true }).fill('2026-12-06')
  await expect(page.locator('.diary-chapter-art')).toHaveAttribute('src', /sagittarius\.webp$/)
  await page.getByRole('button', { name: 'รายปี', exact: true }).click()
  const covers = page.locator('.zodiac-cover')
  await expect(covers).toHaveCount(12)
  await expect
    .poll(() =>
      covers
        .locator('img')
        .evaluateAll(
          (nodes) =>
            nodes.filter(
              (node) =>
                (node as HTMLImageElement).complete && (node as HTMLImageElement).naturalWidth > 0,
            ).length,
        ),
    )
    .toBe(12)
  const signs = await covers.evaluateAll((nodes) =>
    nodes.map((node) => node.getAttribute('data-sign')),
  )
  expect(new Set(signs).size).toBe(12)
  for (const size of [
    { width: 1440, height: 900 },
    { width: 1280, height: 720 },
  ]) {
    await page.setViewportSize(size)
    for (const cover of await covers.all()) await expect(cover).toBeInViewport({ ratio: 1 })
  }
  await covers.filter({ hasText: 'สิงหาคม' }).click()
  await expect(page.locator('.diary-book-panel')).toHaveAttribute('data-sign', 'leo')
  await expect(page.locator('.diary-chapter-art')).toHaveAttribute('src', /leo\.webp$/)
  await page.evaluate(() => {
    location.hash = 'overview'
  })
  await expect(page.locator('html')).toHaveAttribute('data-page', 'overview')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'aurora')
  expect(
    await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--page-base').trim(),
    ),
  ).toBe('#eef0f3')
})

test('mobile summary expands without hiding book navigation or overflowing the document', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#journal')
  const toggle = page.getByRole('button', { name: /สรุปและอารมณ์/ })
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('.diary-index-body')).toBeHidden()
  await toggle.click()
  await expect(page.locator('.diary-index-body')).toBeVisible()
  await toggle.click()
  await page.getByRole('button', { name: 'รายปี', exact: true }).click()
  await expect(page.locator('.zodiac-cover')).toHaveCount(12)
  await page.locator('.zodiac-cover').first().click()
  await expect(page.locator('.diary-book-panel')).toHaveAttribute('data-sign', 'capricorn')
  const overflow = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth > innerWidth,
    height: document.documentElement.scrollHeight > innerHeight,
  }))
  expect(overflow).toEqual({ width: false, height: false })
})
