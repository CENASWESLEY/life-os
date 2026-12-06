import { expect, test } from '@playwright/test'

test('desktop navigation stays at the viewport center without overlapping tools', async ({
  page,
}) => {
  await page.goto('/?theme=aurora#overview')
  for (const width of [1280, 1366, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 })
    const nav = await page.getByRole('navigation', { name: 'พื้นที่หลัก' }).boundingBox()
    const identity = await page.locator('.header-identity').boundingBox()
    const tools = await page.locator('.header-actions').boundingBox()
    expect(Math.abs(nav!.x + nav!.width / 2 - width / 2)).toBeLessThan(1)
    expect(nav!.x).toBeGreaterThan(identity!.x + identity!.width + 12)
    expect(nav!.x + nav!.width + 12).toBeLessThan(tools!.x)
  }
})

test('dark Eisenhower text stays readable for both empty and populated quadrants', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/?theme=gold#tasks')
  const contrastFailures = async () =>
    page.locator('.station-matrix').evaluate((matrix) => {
      const rgb = (text: string) => (text.match(/[\d.]+/g) || []).map(Number).slice(0, 3)
      const luminance = (values: number[]) =>
        values
          .map((value) => {
            const s = value / 255
            return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
          })
          .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0)
      return [...matrix.querySelectorAll('.station-panel')].flatMap((panel) => {
        const gradient = getComputedStyle(panel).backgroundImage
        const stops = [...gradient.matchAll(/rgb\([^)]+\)/g)].map((match) => rgb(match[0]))
        // Illustrated panels keep their live text in the solid left reading ground.
        const ground = getComputedStyle(panel).getPropertyValue('--matrix-ground').trim()
        if (/^#[0-9a-f]{6}$/i.test(ground))
          stops.splice(
            0,
            stops.length,
            ground
              .slice(1)
              .match(/../g)!
              .map((part) => parseInt(part, 16)),
          )
        if (!stops.length) stops.push(rgb(getComputedStyle(panel).backgroundColor))
        return [
          ...panel.querySelectorAll(
            'h2,.task-title,.task-meta,.empty-state h3,.empty-state p,.empty-state button,.pager > span',
          ),
        ].flatMap((node) => {
          if (!node.textContent?.trim()) return []
          const text = luminance(rgb(getComputedStyle(node).color))
          const ratio = Math.min(
            ...stops.map((stop) => {
              const background = luminance(stop)
              return (Math.max(text, background) + 0.05) / (Math.min(text, background) + 0.05)
            }),
          )
          return ratio < 4.5 ? [{ text: node.textContent, ratio }] : []
        })
      })
    })
  await expect(page.locator('.station-matrix .empty-state')).toHaveCount(4)
  await expect.poll(contrastFailures).toEqual([])
  await page.goto('/#overview')
  await page.getByRole('button', { name: 'ลองข้อมูลตัวอย่าง', exact: true }).click()
  await page.goto('/#tasks')
  await expect(page.locator('.station-matrix .task-title').first()).toBeVisible()
  await expect.poll(contrastFailures).toEqual([])
})

test('selected photographs load locally, with no decorative food-page image', async ({
  page,
  request,
}) => {
  await page.goto('/?theme=aurora#overview')
  const urls = new Set<string>()
  for (const route of [
    'overview',
    'today',
    'tasks',
    'calendar',
    'goals',
    'library',
    'food',
    'exercise',
  ]) {
    await page.goto(`/#${route}`)
    const photo = await page
      .locator('.ambient-photo')
      .evaluate((node) => getComputedStyle(node).backgroundImage)
    if (route === 'food') expect(photo).toBe('none')
    else {
      expect(photo).not.toBe('none')
      urls.add(photo.slice(5, -2))
    }
  }
  await page.goto('/#overview')
  for (const tile of await page.locator('.insight-tile').all()) {
    const surface = await tile.evaluate((node) => ({
      image: getComputedStyle(node, '::before').backgroundImage,
      shadow: getComputedStyle(node).boxShadow,
      pointerEvents: getComputedStyle(node, '::before').pointerEvents,
    }))
    const title = await tile.locator('.insight-tile-title').innerText()
    if (['งานที่รอคุณ', 'ภาพรวมเป้าหมาย'].includes(title)) expect(surface.image).toBe('none')
    else {
      expect(surface.image).not.toBe('none')
      urls.add(surface.image.slice(5, -2))
    }
    expect(surface.shadow).toContain('inset')
    expect(surface.pointerEvents).toBe('none')
  }
  for (const url of urls) {
    expect(new URL(url).origin).toBe('http://127.0.0.1:5173')
    const response = await request.get(url)
    expect(response.ok()).toBe(true)
    expect(response.headers()['content-type']).toContain('image/')
  }
  await page.goto('/#food')
  expect(
    await page
      .locator('.journal-primary > .journal-section')
      .first()
      .evaluate((node) => getComputedStyle(node, '::before').backgroundImage),
  ).toBe('none')
})
