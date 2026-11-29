import { expect, test } from '@playwright/test'
import { fillField } from './helpers'

test('24-hour inputs preserve midnight and 23:59, reject 24:00, and match calendar labels', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/#food')
  await page
    .locator('.station-title')
    .getByRole('button', { name: 'บันทึกอาหาร', exact: true })
    .click()
  const dialog = page.getByRole('dialog', { name: 'บันทึกอาหาร', exact: true })
  await fillField(dialog, 'ชื่ออาหาร', 'มื้อดึก')
  await fillField(dialog, 'เวลาที่รับประทาน', '23:59')
  await expect(dialog.getByLabel('เวลาที่รับประทาน', { exact: true })).toHaveAttribute('type', 'text')
  await dialog.getByRole('button', { name: 'เก็บไว้', exact: true }).click()
  await expect(page.getByRole('button', { name: 'มื้อดึก เวลา 23:59', exact: true })).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'มื้อดึก เวลา 23:59', exact: true }).click()
  await fillField(dialog, 'เวลาที่รับประทาน', '00:00')
  await dialog.getByRole('button', { name: 'บันทึก', exact: true }).click()
  await page.getByRole('button', { name: 'มื้อดึก เวลา 00:00', exact: true }).click()
  await fillField(dialog, 'เวลาที่รับประทาน', '24:00')
  await dialog.getByRole('button', { name: 'บันทึก', exact: true }).click()
  expect(
    await dialog
      .getByLabel('เวลาที่รับประทาน', { exact: true })
      .evaluate((input: HTMLInputElement) => input.validity.patternMismatch),
  ).toBe(true)
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('life-os:data:v1')!).meals[0].time),
  ).toBe('00:00')
  await dialog.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
  await expect(page.locator('.clock-label').first()).toHaveText('00:00')
  await page.goto('/#calendar')
  await expect(page.getByRole('button', { name: /^00:00–05:59/ })).toBeVisible()
  await page.getByRole('button', { name: /^18:00–23:59/ }).click()
  await expect(page.locator('.fixed-hours > span').last()).toHaveText('23:59')
})
