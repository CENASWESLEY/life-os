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
    if (route === 'tasks') {
      const illustrations = page.locator('.matrix-animal-art')
      await expect(illustrations).toHaveCount(4)
      await expect
        .poll(() =>
          illustrations.evaluateAll(
            (nodes) =>
              nodes.filter(
                (node) =>
                  (node as HTMLImageElement).complete &&
                  (node as HTMLImageElement).naturalWidth > 0,
              ).length,
          ),
        )
        .toBe(4)
      for (const image of await illustrations.all())
        await expect(image).toHaveAttribute(
          'src',
          /\/life-os\/images\/eisenhower\/(dragon|tiger|rhino|otters)\.webp$/,
        )
    }
    if (route === 'overview') {
      await page.getByRole('button', { name: 'สลับโหมดราชสำนัก', exact: true }).click()
      const image = await page
        .locator('.royal-scene')
        .evaluate((node) => getComputedStyle(node).backgroundImage)
      const imageURL = image.slice(5, -2)
      expect(new URL(imageURL).pathname).toBe('/life-os/images/wallpapers/royal-crimson.webp')
      const imageResponse = await page.request.get(imageURL)
      expect(imageResponse.headers()['content-type']).toContain('image/webp')
      await page.getByRole('button', { name: 'สลับโหมดราชสำนัก', exact: true }).click()
    }
    if (route === 'journal') {
      await page.getByRole('button', { name: 'รายปี', exact: true }).click()
      await expect(page.locator('.zodiac-cover-art')).toHaveCount(12)
      await expect
        .poll(() =>
          page
            .locator('.zodiac-cover-art')
            .evaluateAll(
              (nodes) =>
                nodes.filter(
                  (node) =>
                    (node as HTMLImageElement).complete &&
                    (node as HTMLImageElement).naturalWidth > 0,
                ).length,
            ),
        )
        .toBe(12)
    }
  }
  await page.evaluate(() => document.fonts.ready)
  expect(failures).toEqual([])
  expect(errors).toEqual([])
})
