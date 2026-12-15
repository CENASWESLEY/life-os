import { expect, test } from '@playwright/test'
import { clearCloudTestRecords, login, settings } from './helpers'
import { fillField, settingsPart } from '../tests/helpers'
import { readFile } from 'node:fs/promises'

test('text-only migration preserves original photos and syncs work without Storage', async ({
  browser,
}) => {
  await clearCloudTestRecords()
  const desktopContext = await browser.newContext()
  const phoneContext = await browser.newContext()
  const desktop = await desktopContext.newPage()
  const phone = await phoneContext.newPage()
  try {
    await desktop.goto('http://127.0.0.1:5191/')
    const legacy = await desktop.evaluate(async () => {
      // @ts-expect-error Vite transforms app modules for this isolated browser.
      const { emptyData, newTask } = await import('/src/lib/model.ts')
      // @ts-expect-error Vite transforms app modules for this isolated browser.
      const { putPhoto } = await import('/src/lib/photos.ts')
      const data = emptyData()
      data.tasks = [{ ...newTask(), title: 'Text-only migrated task' }]
      data.preferences.profileName = 'Text-only workspace'
      data.preferences.profilePhotoId = 'local-only-portrait'
      data.meals = [
        {
          id: 'text-only-meal',
          date: '2026-12-15',
          title: 'Local lunch',
          mealType: 'lunch',
          time: '12:00',
          calories: 450,
          photoId: 'local-only-lunch',
          notes: 'Meal text survives',
          createdAt: new Date().toISOString(),
        },
      ]
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 4
      const blob = await new Promise<Blob>((resolve) =>
        canvas.toBlob((value) => resolve(value!), 'image/png'),
      )
      await putPhoto('local-only-portrait', blob)
      await putPhoto('local-only-lunch', blob)
      const raw = JSON.stringify(data)
      localStorage.setItem('life-os:data:v1', raw)
      return raw
    })
    await login(desktop, true, 'http://127.0.0.1:5191')
    let dialog = await settings(desktop)
    await expect(dialog.getByText(/ซิงก์เฉพาะข้อความ ·/)).toBeVisible()
    await expect(dialog.getByText(/ไม่ส่งรูปที่อัปโหลด 2 รูป/)).toBeVisible()
    const originalDownloadEvent = desktop.waitForEvent('download')
    await dialog.getByRole('button', { name: 'สำรองข้อมูลเดิมพร้อมรูป', exact: true }).click()
    const originalDownload = await originalDownloadEvent
    const originalBackup = JSON.parse(await readFile((await originalDownload.path())!, 'utf8'))
    expect(originalBackup.preferences.profilePhotoId).toBe('local-only-portrait')
    expect(originalBackup.photos.map((photo: { id: string }) => photo.id).sort()).toEqual([
      'local-only-lunch',
      'local-only-portrait',
    ])
    await dialog.getByRole('button', { name: 'นำข้อมูลในเครื่องขึ้น Cloud', exact: true }).click()
    await dialog.getByRole('button', { name: 'ยืนยันรวมข้อมูลเดิม', exact: true }).click()
    await expect(desktop.locator('.cloud-status')).toContainText('ซิงก์กับ Cloud แล้ว')
    await dialog.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
    expect(await desktop.evaluate(() => localStorage.getItem('life-os:data:v1'))).toBe(legacy)
    expect(
      await desktop.evaluate(async () => {
        // @ts-expect-error Vite transforms this app module for the browser.
        const { getLocalPhoto } = await import('/src/lib/photos.ts')
        return (
          !!(await getLocalPhoto('local-only-portrait')) &&
          !!(await getLocalPhoto('local-only-lunch'))
        )
      }),
    ).toBe(true)

    await login(phone, true, 'http://127.0.0.1:5191')
    dialog = await settings(phone)
    await settingsPart(dialog, 'สำรอง')
    const downloadEvent = phone.waitForEvent('download')
    await dialog.getByRole('button', { name: 'ส่งออกข้อมูล', exact: true }).click()
    const download = await downloadEvent
    const backup = JSON.parse(await readFile((await download.path())!, 'utf8'))
    expect(
      backup.tasks.some((task: { title: string }) => task.title === 'Text-only migrated task'),
    ).toBe(true)
    expect(backup.meals.find((meal: { id: string }) => meal.id === 'text-only-meal')).toMatchObject(
      { photoId: '', notes: 'Meal text survives' },
    )
    expect(backup.preferences.profileName).toBe('Text-only workspace')
    expect(backup.preferences.profilePhotoId).toBe('')
    await dialog.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()

    await phone.getByRole('button', { name: 'จดเพิ่ม', exact: true }).first().click()
    dialog = phone.getByRole('dialog')
    await fillField(dialog, 'สิ่งที่ต้องทำ', 'Created on phone without Storage')
    await dialog.getByRole('button', { name: 'เก็บไว้', exact: true }).click()
    await expect(phone.locator('.cloud-status')).toContainText('ซิงก์กับ Cloud แล้ว')
    await expect(desktop.locator('.insight-peach .insight-tile-reading > strong')).toHaveText(
      '2งาน',
    )
  } finally {
    await desktopContext.close()
    await phoneContext.close()
  }
})
