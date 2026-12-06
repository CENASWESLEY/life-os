import { expect, test } from '@playwright/test'

test('the production app and assets load under the GitHub Pages subdirectory', async ({
  page,
  baseURL,
}) => {
  const failures: string[] = [],
    errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('response', (response) => {
    if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`)
  })

  const response = await page.goto(baseURL!)
  expect(response?.status()).toBe(200)
  const scripts = await page
    .locator('script[src]')
    .evaluateAll((nodes) => nodes.map((node) => (node as HTMLScriptElement).src))
  expect(scripts.length).toBeGreaterThan(0)
  for (const script of scripts) {
    expect(new URL(script).pathname).toMatch(/^\/life-os\/assets\/.+\.js$/)
  }

  for (const route of [
    'overview',
    'today',
    'tasks',
    'goals',
    'calendar',
    'library',
    'food',
    'exercise',
    'journal',
  ]) {
    await page.goto(`${baseURL}#${route}`)
    await expect(page.locator('h1')).toBeVisible()
    await expect(page.locator('.app-shell')).toHaveAttribute('data-page', route)
  }
  await page.evaluate(() => document.fonts.ready)
  expect(failures).toEqual([])
  expect(errors).toEqual([])
})
