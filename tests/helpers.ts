import { expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

export async function showField(dialog: Locator, field: Locator) {
  const form = dialog.locator('.form-paged')
  if (await form.count()) await expect(form).toHaveAttribute('data-layout-ready', 'true')
  if (await field.isVisible()) return
  const previous = dialog.getByRole('button', { name: 'ก่อนหน้า', exact: true })
  for (let index = 0; index < 25 && (await previous.isEnabled()); index++) await previous.click()
  const next = dialog.getByRole('button', { name: 'ถัดไป', exact: true })
  for (let index = 0; index < 25; index++) {
    if (await field.isVisible()) return
    if (!(await next.isEnabled())) break
    await next.click()
  }
  await expect(field).toBeVisible()
}
export async function fillField(dialog: Locator, label: string, value: string) {
  const field = dialog.getByLabel(label, { exact: true })
  await showField(dialog, field)
  await field.fill(value)
}
export async function selectField(dialog: Locator, label: string, value: string) {
  const field = dialog.getByLabel(label, { exact: true })
  await showField(dialog, field)
  await field.selectOption(value)
}
export async function settingsPart(dialog: Locator, label: string) {
  await dialog.locator(`.settings-section[data-page-label="${label}"]`).scrollIntoViewIfNeeded()
}

export async function setMotion(page: Page, enabled: boolean) {
  await page.getByRole('button', { name: 'สำรองข้อมูล', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await settingsPart(dialog, 'หน้าตา')
  await dialog.getByRole('checkbox', { name: 'การเคลื่อนไหวเบา ๆ', exact: true }).setChecked(enabled)
  await dialog.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
}
