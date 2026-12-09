import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { emptyData } from '../src/lib/model'
import { fillField, showField, setMotion } from './helpers'

async function seed(page: Page) {
  await page.clock.install({ time: new Date('2026-12-07T03:00:00Z') })
  await page.goto('/#food')
  const data = emptyData()
  data.preferences.theme = 'gold'
  data.meals = [
    {
      id: 'lunch',
      title: 'ข้าว   ไข่เจียว',
      date: '2026-12-07',
      time: '12:30',
      mealType: 'lunch',
      photoId: '',
      calories: null,
      notes: '',
      createdAt: '2026-12-07T03:00:00.000Z',
    },
  ]
  await page.evaluate((data) => localStorage.setItem('life-os:data:v1', JSON.stringify(data)), data)
  await page.reload()
}

test('decorative meal art is stable, never counted as a photo or calories, and yields to uploads', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await seed(page)
  const image = page.locator('.journal-record img[data-meal-illustration]')
  await expect(image).toHaveCount(1)
  const src = await image.getAttribute('src')
  await expect
    .poll(() => image.evaluate((img) => (img as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0)
  await expect(page.locator('.journal-metrics > div').nth(3)).toContainText('0')
  await expect(page.locator('.journal-data-note')).toContainText('0/1')
  await expect(page.locator('.journal-record')).toContainText('ยังไม่ระบุ kcal')
  await expect(page.locator('.journal-ranking li').first()).toContainText('ข้าว ไข่เจียว')
  await page.reload()
  await expect(image).toHaveAttribute('src', src!)
  await page.locator('.journal-record').click()
  const dialog = page.getByRole('dialog', { name: 'บันทึกอาหาร', exact: true })
  const png = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 80
    c.height = 60
    c.getContext('2d')!.fillRect(0, 0, 80, 60)
    return c.toDataURL().split(',')[1]
  })
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'my-lunch.png',
    mimeType: 'image/png',
    buffer: Buffer.from(png, 'base64'),
  })
  await showField(dialog, dialog.getByAltText('ตัวอย่างรูปอาหารก่อนบันทึก'))
  await dialog.getByRole('button', { name: 'บันทึก', exact: true }).click()
  await expect(page.getByAltText('อาหาร ข้าว   ไข่เจียว')).toBeVisible()
  await expect(image).toHaveCount(0)
  await expect(page.locator('.journal-metrics > div').nth(3)).toContainText('1')
  await page.reload()
  await expect(page.getByAltText('อาหาร ข้าว   ไข่เจียว')).toBeVisible()
})

test('culinary theme, motion controls and all calendar views remain usable on phones and desktop', async ({
  page,
}) => {
  await seed(page)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  for (const theme of ['ivory', 'gold', 'aurora']) {
    await page.goto(`/?theme=${theme}#food`)
    await expect(page.locator('.culinary-page-art')).toBeVisible()
    await expect(page.locator('.culinary-clock-dish')).toHaveAttribute('src', /donburi\.webp$/)
    for (const size of [
      { width: 1440, height: 900 },
      { width: 844, height: 390 },
      { width: 320, height: 568 },
    ]) {
      await page.setViewportSize(size)
      for (const view of ['รายเดือน', 'รายปี', 'รายวัน']) {
        await page.getByRole('button', { name: view, exact: true }).click()
        expect(
          await page.evaluate(
            () =>
              document.documentElement.scrollHeight <= innerHeight &&
              document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true)
      }
      const scroller = page.getByRole('region', { name: 'บันทึกและสถิติอาหาร' })
      await page.locator('.journal-record').scrollIntoViewIfNeeded()
      await expect(page.locator('.journal-record')).toBeInViewport()
      expect(await scroller.evaluate((n) => n.scrollTop > 0)).toBe(true)
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.getByRole('region', { name: 'บันทึกและสถิติอาหาร' }).evaluate((n) => (n.scrollTop = 0))
  await setMotion(page, false)
  await expect(page.locator('.culinary-steam i').first()).toHaveCSS(
    'animation-play-state',
    'paused',
  )
  await setMotion(page, true)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('.culinary-steam i').first()).toHaveCSS('animation-name', 'none')
  await page.goto('/#exercise')
  await expect(page.locator('.culinary-page-art')).toBeHidden()
  expect(errors).toEqual([])
})

test('saving a meal without a photo automatically supplies an illustration', async ({ page }) => {
  await page.goto('/#food')
  await page.getByRole('button', { name: 'บันทึกอาหารมื้อแรก', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'บันทึกอาหาร', exact: true })
  await fillField(dialog, 'ชื่ออาหาร', 'มื้อที่ไม่ได้ถ่ายรูป')
  await dialog.getByRole('button', { name: 'เก็บไว้', exact: true }).click()
  await expect(page.locator('.journal-record img[data-meal-illustration]')).toHaveCount(1)
  await expect(page.locator('.journal-record')).toContainText('ภาพประกอบ')
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem('life-os:data:v1')!).meals[0].photoId,
    ),
  ).toBe('')
})
