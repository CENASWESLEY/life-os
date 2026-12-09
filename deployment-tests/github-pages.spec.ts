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

  for (const route of ['overview', 'tasks', 'goals', 'calendar', 'food', 'exercise', 'journal']) {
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
      await expect(page.locator('.royal-scene')).toHaveCount(0)
      await expect(page.locator('.overview-identity-art')).toHaveAttribute(
        'src',
        /\/life-os\/images\/zodiac\//,
      )
    }
    if (route === 'food') {
      const art = page.locator('.culinary-clock-dish,.orbit-food-art')
      await expect(art).toHaveCount(5)
      await expect
        .poll(() =>
          art.evaluateAll(
            (nodes) => nodes.filter((node) => (node as HTMLImageElement).naturalWidth > 0).length,
          ),
        )
        .toBe(5)
      for (const image of await art.all())
        await expect(image).toHaveAttribute('src', /\/life-os\/images\/culinary\/[a-z-]+\.webp$/)
      expect(
        await page
          .locator('.culinary-page-art')
          .evaluate((node) => getComputedStyle(node).backgroundImage),
      ).toContain('/life-os/images/culinary/culinary-backdrop-v2.webp')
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
