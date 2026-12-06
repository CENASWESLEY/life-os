import { test, expect } from '@playwright/test'
import { fillField, showField } from './helpers'

const quadrants = [
  { id: 'do', animal: 'dragon', label: 'สำคัญ · เร่งด่วน' },
  { id: 'schedule', animal: 'tiger', label: 'สำคัญ · ไม่เร่งด่วน' },
  { id: 'delegate', animal: 'rhino', label: 'ไม่สำคัญ · เร่งด่วน' },
  { id: 'eliminate', animal: 'otters', label: 'ไม่สำคัญ · ไม่เร่งด่วน' },
]

test('Chinese clock, animal sequence and auras respect motion preferences', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/?theme=gold#tasks')
  await expect(page.locator('.ambient-photo')).toBeHidden()
  await expect(page.locator('.matrix-clock-wheel')).toHaveCSS('animation-duration', '160s')
  await expect(page.locator('.ambient-surface > .matrix-clock-scene')).toHaveCount(1)
  const clockSize = await page.locator('.matrix-clock-position').boundingBox()
  expect(clockSize!.width).toBeGreaterThan(1440)
  await expect(page.locator('.animal-outline-mark')).toHaveCount(4)
  expect(
    await page
      .locator('.animal-outline-mark path')
      .evaluateAll((nodes) => nodes.every((node) => getComputedStyle(node).fill === 'none')),
  ).toBe(true)
  await expect(page.locator('.matrix-card-aura')).toHaveCount(4)
  await page.getByRole('button', { name: 'หยุดการเคลื่อนไหว', exact: true }).click()
  await expect(page.locator('.matrix-clock-wheel')).toHaveCSS('animation-play-state', 'paused')
  await expect(page.locator('.matrix-card-aura i').first()).toHaveCSS(
    'animation-play-state',
    'paused',
  )
  await page.getByRole('button', { name: 'เปิดการเคลื่อนไหว', exact: true }).click()
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(page.locator('.matrix-clock-wheel')).toHaveCSS('animation-play-state', 'paused')
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: false })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('.matrix-clock-wheel')).toHaveCSS('animation-name', 'none')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  for (let index = 0; index < 4; index++) {
    await page.locator('.matrix-clock-animals span').evaluateAll(
      (nodes, time) => {
        nodes.forEach((node) => {
          const animation = node.getAnimations()[0]
          animation.pause()
          animation.currentTime = time
        })
      },
      index * 10_000 + 1000,
    )
    await expect(page.locator('.matrix-clock-animals span').nth(index)).toHaveCSS('opacity', '1')
  }
  await page.goto('/?theme=ivory#tasks')
  await expect(page.locator('.clock-ground')).toHaveCSS('stroke', 'rgb(255, 250, 240)')
})

test('four illustrated quadrants load in every theme and create tasks in the selected quadrant', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/?theme=gold#tasks')
  for (const theme of ['gold', 'ivory', 'aurora']) {
    await page.goto(`/?theme=${theme}#tasks`)
    await expect(page.locator('.matrix-illustrated')).toHaveCount(4)
    for (const item of quadrants) {
      const panel = page.locator(`.matrix-animal-${item.id}`)
      await expect(panel.locator('h2')).toContainText(item.label)
      await expect(panel.locator('img')).toHaveAttribute(
        'src',
        new RegExp(`${item.animal}\\.webp$`),
      )
      await expect
        .poll(() => panel.locator('img').evaluate((img) => (img as HTMLImageElement).naturalWidth))
        .toBeGreaterThan(0)
      await expect(panel).toBeInViewport({ ratio: 1 })
    }
  }
  for (const item of quadrants) {
    const panel = page.locator(`.matrix-animal-${item.id}`)
    await panel.getByRole('button', { name: 'เพิ่มงาน', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await fillField(dialog, 'สิ่งที่ต้องทำ', `งานทดสอบ${item.animal}`)
    const field = dialog.getByLabel('ความสำคัญ', { exact: true })
    await showField(dialog, field)
    await expect(field).toHaveValue(item.id)
    await dialog.getByRole('button', { name: 'เก็บไว้', exact: true }).click()
    await expect(panel.locator('.task-title')).toHaveText(`งานทดสอบ${item.animal}`)
    await expect(panel.locator('.task-row')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    expect(
      await panel
        .locator('.task-row')
        .evaluate((node) => getComputedStyle(node, '::before').content),
    ).toBe('none')
  }
  await page.locator('.matrix-animal-do').getByRole('checkbox').click()
  await expect(page.locator('.matrix-animal-do .task-title')).toHaveCount(0)
  await page.locator('.station-filter select').selectOption('done')
  await expect(page.locator('.matrix-animal-do .task-title')).toHaveText('งานทดสอบdragon')
})

test('mobile changes all animal quadrants and stays within the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#tasks')
  for (const item of quadrants) {
    await page.getByRole('combobox', { name: 'กลุ่ม Eisenhower', exact: true }).selectOption(item.id)
    const panel = page.locator(`.matrix-animal-${item.id}`)
    await expect(panel).toBeInViewport({ ratio: 1 })
    await expect(panel.locator('img')).toHaveAttribute('src', new RegExp(`${item.animal}\\.webp$`))
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth > innerWidth ||
        document.documentElement.scrollHeight > innerHeight,
    )
    expect(overflow).toBe(false)
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('.matrix-animal-art')).toHaveCSS('transition-duration', '0s')
})
