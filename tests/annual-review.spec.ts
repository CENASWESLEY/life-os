import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

async function openReview(page: Page, year = '2026') {
  await page.goto('/#journal')
  await page.getByRole('button', { name: 'ทบทวนปี', exact: true }).click()
  const selector = page.getByRole('spinbutton', { name: 'ปีของสมุด' })
  await selector.fill(year)
  await selector.press('Tab')
}

test('writes independent yearly reflections and checklists, exports them, and fits mobile/dark mode', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openReview(page)
  await page.getByLabel('รีวิวปีนี้', { exact: true }).fill('ปีนี้ได้รู้จักตัวเองมากขึ้น')
  await page.getByLabel('เรื่องที่ภูมิใจในปีนี้', { exact: true }).fill('กลับมาออกกำลังกายสม่ำเสมอ')
  await page.getByLabel('บทเรียนของปีนี้', { exact: true }).fill('พักให้พอและให้เวลากับสิ่งสำคัญ')
  for (const title of ['อ่านหนังสือ 12 เล่ม', 'วางแผนทริปกับครอบครัว']) {
    await page.getByLabel('สิ่งที่อยากทำในปีนี้', { exact: true }).fill(title)
    await page.getByRole('button', { name: 'เพิ่มเป้าหมายรายปี', exact: true }).click()
  }
  await page.getByRole('checkbox', { name: 'ทำ อ่านหนังสือ 12 เล่ม สำเร็จ', exact: true }).check()
  await expect(page.locator('.annual-goal-heading strong')).toHaveText('50%')
  await page.getByRole('button', { name: 'บันทึกรีวิวและเป้าหมาย', exact: true }).click()
  await expect(page.locator('.annual-review-footer [role="status"]')).toHaveText('บันทึกรีวิวรายปีแล้ว')
  await page.reload()
  await openReview(page)
  await expect(page.getByLabel('รีวิวปีนี้', { exact: true })).toHaveValue('ปีนี้ได้รู้จักตัวเองมากขึ้น')
  await expect(
    page.getByRole('checkbox', { name: 'ทำ อ่านหนังสือ 12 เล่ม สำเร็จ', exact: true }),
  ).toBeChecked()
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'ดาวน์โหลดเล่มนี้', exact: true }).click()
  const file = await downloading
  const book = await readFile((await file.path())!, 'utf8')
  expect(book).toContain('ปีนี้ได้รู้จักตัวเองมากขึ้น')
  expect(book).toContain('☑ อ่านหนังสือ 12 เล่ม')
  await page.getByRole('spinbutton', { name: 'ปีของสมุด' }).fill('2027')
  await page.getByRole('spinbutton', { name: 'ปีของสมุด' }).press('Tab')
  await expect(page.getByLabel('รีวิวปีนี้', { exact: true })).toHaveValue('')
  await page.getByLabel('รีวิวปีนี้', { exact: true }).fill('อีกบทหนึ่งของชีวิต')
  await page.getByRole('button', { name: 'บันทึกรีวิวและเป้าหมาย', exact: true }).click()
  await page.getByRole('spinbutton', { name: 'ปีของสมุด' }).fill('2026')
  await page.getByRole('spinbutton', { name: 'ปีของสมุด' }).press('Tab')
  await expect(page.getByLabel('รีวิวปีนี้', { exact: true })).toHaveValue('ปีนี้ได้รู้จักตัวเองมากขึ้น')
  await page.screenshot({ path: info.outputPath('annual-review-desktop.png') })
  await page.getByRole('button', { name: /เปลี่ยนเป็นธีม/ }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByLabel('รีวิวปีนี้', { exact: true }).scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('annual-review-mobile-dark.png') })
  const bounds = await page.evaluate(() => ({
    h: innerHeight,
    sh: document.documentElement.scrollHeight,
    w: innerWidth,
    sw: document.documentElement.scrollWidth,
  }))
  expect(bounds.sh).toBeLessThanOrEqual(bounds.h + 1)
  expect(bounds.sw).toBeLessThanOrEqual(bounds.w)
})

test('recovers annual drafts and retries a quota-failed save without a false conflict', async ({
  page,
}) => {
  await openReview(page)
  await page.getByLabel('รีวิวปีนี้', { exact: true }).fill('ฉบับร่างรายปีที่ต้องไม่หาย')
  page.once('dialog', (dialog) => void dialog.accept())
  await page.reload()
  await openReview(page)
  await expect(page.getByLabel('รีวิวปีนี้', { exact: true })).toHaveValue('ฉบับร่างรายปีที่ต้องไม่หาย')
  await page.evaluate(() => {
    const original = Storage.prototype.setItem
    Object.defineProperty(window, 'restoreAnnualWrite', {
      configurable: true,
      value: () => {
        Storage.prototype.setItem = original
      },
    })
    Storage.prototype.setItem = function (key, value) {
      if (key === 'life-os:data:v1') throw new DOMException('Full', 'QuotaExceededError')
      return original.call(this, key, value)
    }
  })
  await page.getByRole('button', { name: 'บันทึกรีวิวและเป้าหมาย', exact: true }).click()
  await expect(page.locator('.annual-review-panel [role="alert"]')).toContainText('ฉบับร่างยังอยู่')
  await expect(page.getByRole('button', { name: 'เปิดรีวิวฉบับล่าสุด', exact: true })).toHaveCount(0)
  await page.evaluate(() =>
    (window as unknown as { restoreAnnualWrite: () => void }).restoreAnnualWrite(),
  )
  await page.getByRole('button', { name: 'บันทึกรีวิวและเป้าหมาย', exact: true }).click()
  await expect(page.locator('.annual-review-footer [role="status"]')).toHaveText('บันทึกรีวิวรายปีแล้ว')
  await page.reload()
  await openReview(page)
  await expect(page.getByLabel('รีวิวปีนี้', { exact: true })).toHaveValue('ฉบับร่างรายปีที่ต้องไม่หาย')
})

test('retains an annual draft when another tab saves a newer revision', async ({
  page,
  context,
}) => {
  await openReview(page)
  await page.getByLabel('รีวิวปีนี้', { exact: true }).fill('ฉบับแรก')
  await page.getByRole('button', { name: 'บันทึกรีวิวและเป้าหมาย', exact: true }).click()
  const other = await context.newPage()
  await openReview(other)
  await other.getByLabel('รีวิวปีนี้', { exact: true }).fill('ฉบับร่างในอีกแท็บ')
  await page.getByLabel('รีวิวปีนี้', { exact: true }).fill('ฉบับบันทึกที่ใหม่กว่า')
  await page.getByRole('button', { name: 'บันทึกรีวิวและเป้าหมาย', exact: true }).click()
  await expect(other.getByRole('button', { name: 'เปิดรีวิวฉบับล่าสุด', exact: true })).toBeVisible()
  await expect(other.getByLabel('รีวิวปีนี้', { exact: true })).toHaveValue('ฉบับร่างในอีกแท็บ')
  await expect(other.getByRole('button', { name: 'บันทึกรีวิวและเป้าหมาย', exact: true })).toBeDisabled()
  await other.getByRole('button', { name: 'เปิดรีวิวฉบับล่าสุด', exact: true }).click()
  await expect(other.getByLabel('รีวิวปีนี้', { exact: true })).toHaveValue('ฉบับบันทึกที่ใหม่กว่า')
  await other.close()
})
