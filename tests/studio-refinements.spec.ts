import { test, expect } from '@playwright/test'
import { fillField, showField } from './helpers'

test('journal follows light and dark themes while retaining monthly art and readable writing', async ({
  page,
}, info) => {
  for (const theme of ['ivory', 'gold', 'aurora']) {
    await page.goto(`/?theme=${theme}#journal`)
    await expect(page.locator('.daily-journal')).toBeVisible()
    await expect(page.locator('html')).toHaveCSS(
      'color-scheme',
      theme === 'gold' ? 'dark' : 'light',
    )
    const colors = await page.locator('.diary-writing-page').evaluate((node) => ({
      bg: getComputedStyle(node).backgroundColor,
      color: getComputedStyle(node).color,
    }))
    expect(colors.bg).toBe(theme === 'gold' ? 'rgb(24, 30, 33)' : 'rgba(255, 253, 247, 0.95)')
    const active = page.locator('.fullpage-nav [aria-current="page"]')
    await expect(active).toHaveCSS('box-shadow', 'none')
    await expect(page.locator('.station-title h1')).toHaveCSS('letter-spacing', 'normal')
    await page.screenshot({ path: info.outputPath(`journal-${theme}.png`) })
  }
  await page.goto('/?theme=ivory#journal')
  await page.getByRole('button', { name: 'รายปี', exact: true }).click()
  await expect(page.locator('.zodiac-cover')).toHaveCount(12)
  await page
    .locator('.zodiac-cover img')
    .evaluateAll((nodes) => Promise.all(nodes.map((node) => (node as HTMLImageElement).decode())))
  await page.screenshot({ path: info.outputPath('journal-shelf-ivory.png') })
  await page.locator('.zodiac-cover').first().click()
  await expect(page.locator('.diary-book-panel')).toBeVisible()
  await page.screenshot({ path: info.outputPath('journal-book-ivory.png') })
})

test('records multiple strength exercises and loads, restores them, and edits one without changing the other', async ({
  page,
}, info) => {
  await page.goto('/#exercise')
  await page.getByRole('button', { name: /อก Bench Press/ }).click()
  const dialog = page.getByRole('dialog', { name: 'บันทึกการออกกำลังกาย' })
  await expect(dialog.getByLabel('ชื่อกิจกรรม', { exact: true })).toHaveValue('Bench Press')
  await fillField(dialog, 'จำนวนครั้งในแต่ละเซ็ต', '12, 10, 8')
  await fillField(dialog, 'น้ำหนักที่ใช้ (กก.)', '22.5')
  await dialog.getByRole('button', { name: 'เก็บไว้', exact: true }).click()
  await page.getByRole('button', { name: /ขาและสะโพก Squat/ }).click()
  await showField(dialog, dialog.getByLabel('เลือกท่าเวท', { exact: true }))
  await dialog.getByLabel('เลือกท่าเวท', { exact: true }).selectOption('Leg Press')
  await fillField(dialog, 'จำนวนครั้งในแต่ละเซ็ต', '10, 10')
  await fillField(dialog, 'น้ำหนักที่ใช้ (กก.)', '60')
  await dialog.getByRole('button', { name: 'เก็บไว้', exact: true }).click()
  await page.reload()
  await expect(page.locator('.training-total > p')).toHaveText('2 ท่า · 5 เซ็ตที่บันทึกไว้')
  await expect(page.locator('.training-total > strong')).toContainText('50')
  await expect(page.locator('.workout-row').filter({ hasText: 'Bench Press' })).toContainText(
    '22.5 กก.',
  )
  await expect(page.locator('.workout-row').filter({ hasText: 'Leg Press' })).toContainText(
    '60 กก.',
  )
  await page.locator('.workout-row').filter({ hasText: 'Bench Press' }).click()
  await fillField(dialog, 'น้ำหนักที่ใช้ (กก.)', '25')
  await dialog.getByRole('button', { name: 'บันทึก', exact: true }).click()
  await expect(page.locator('.workout-row').filter({ hasText: 'Bench Press' })).toContainText(
    '25 กก.',
  )
  await expect(page.locator('.workout-row').filter({ hasText: 'Leg Press' })).toContainText(
    '60 กก.',
  )
  await page.getByRole('button', { name: 'ปิดข้อความ', exact: true }).click()
  await page
    .locator('.health-scroll')
    .evaluate((node) => node.scrollTo({ top: 0, behavior: 'instant' }))
  await page.screenshot({ path: info.outputPath('training-desktop.png') })
  await page.setViewportSize({ width: 390, height: 844 })
  await page
    .locator('.health-scroll')
    .evaluate((node) => node.scrollTo({ top: 0, behavior: 'instant' }))
  await page.screenshot({ path: info.outputPath('training-mobile.png') })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.locator('.training-today-list button').filter({ hasText: 'Bench Press' }).click()
  await fillField(dialog, 'น้ำหนักที่ใช้ (กก.)', '27.5')
  await page.screenshot({ path: info.outputPath('training-form-mobile.png') })
  await dialog.getByRole('button', { name: 'บันทึก', exact: true }).click()
  await expect(page.locator('.training-today-list')).toContainText('27.5 กก.')
  await expect(page.locator('.training-today-list')).toContainText('60 กก.')
})
