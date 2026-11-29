import { expect } from '@playwright/test'
import type { Locator } from '@playwright/test'

export async function showField(dialog: Locator, field: Locator) {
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
