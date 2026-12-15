import { expect, test } from '@playwright/test'
import { authorizeDevice, clearCloudTestRecords, cloudRecords, login, settings } from './helpers'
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
  const storageRequests: string[] = []
  for (const page of [desktop, phone])
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (url.port === '9199' || url.hostname === 'firebasestorage.googleapis.com')
        storageRequests.push(request.url())
    })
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
    let personal = await settings(desktop)
    await personal.getByRole('checkbox', { name: /^นี่คือเครื่องส่วนตัว/ }).check()
    await personal.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
    const desktopUID = await login(desktop, false, 'http://127.0.0.1:5191')
    let dialog = await settings(desktop)
    await expect(dialog.getByText(/รูปภาพและตำแหน่งภาพตั้งแยกในแต่ละเครื่อง/)).toBeVisible()
    await settingsPart(dialog, 'โปรไฟล์')
    await dialog
      .getByLabel('อัปโหลดรูปโปรไฟล์', { exact: true })
      .setInputFiles('public/images/supavit.jpg')
    await expect(dialog.getByRole('button', { name: 'บันทึกโปรไฟล์', exact: true })).toBeEnabled()
    await dialog.getByLabel('ตำแหน่งรูปแนวตั้ง', { exact: true }).fill('18')
    await dialog.getByRole('button', { name: 'บันทึกโปรไฟล์', exact: true }).click()
    await expect(dialog.locator('.profile-editor [role="status"]')).toHaveText('บันทึกโปรไฟล์แล้ว')
    await authorizeDevice(desktopUID)
    await dialog.getByRole('button', { name: 'ตรวจสิทธิ์และซิงก์อีกครั้ง', exact: true }).click()
    await expect(desktop.locator('.cloud-status')).toContainText('ซิงก์กับ Cloud แล้ว')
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

    await phone.goto('http://127.0.0.1:5191/')
    personal = await settings(phone)
    await personal.getByRole('checkbox', { name: /^นี่คือเครื่องส่วนตัว/ }).check()
    await personal.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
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

    dialog = await settings(desktop)
    await settingsPart(dialog, 'ภาพพื้นหลัง')
    await dialog.getByRole('button', { name: 'การ์ดภาพรวม', exact: true }).click()
    await dialog.getByRole('button', { name: 'ภาพรวม · อาหาร', exact: true }).click()
    await dialog
      .getByLabel('อัปโหลดภาพพื้นหลัง', { exact: true })
      .setInputFiles('public/images/supavit.jpg')
    await expect(dialog.getByRole('button', { name: 'บันทึกภาพพื้นหลัง', exact: true })).toBeEnabled()
    await dialog.getByLabel('ตำแหน่งภาพพื้นหลัง', { exact: true }).fill('32')
    await dialog.getByRole('button', { name: 'บันทึกภาพพื้นหลัง', exact: true }).click()
    await expect(dialog.locator('.background-editor [role="status"]')).toContainText(
      'บันทึกภาพพื้นหลังแล้ว',
    )
    await dialog.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()

    dialog = await settings(phone)
    await settingsPart(dialog, 'โปรไฟล์')
    await dialog.getByLabel('ชื่อที่แสดง', { exact: true }).fill('Shared name from phone')
    await dialog
      .getByLabel('อัปโหลดรูปโปรไฟล์', { exact: true })
      .setInputFiles('public/images/supavit.jpg')
    await expect(dialog.getByRole('button', { name: 'บันทึกโปรไฟล์', exact: true })).toBeEnabled()
    await dialog.getByLabel('ตำแหน่งรูปแนวตั้ง', { exact: true }).fill('65')
    await dialog.getByRole('button', { name: 'บันทึกโปรไฟล์', exact: true }).click()
    await expect(dialog.locator('.profile-editor [role="status"]')).toHaveText('บันทึกโปรไฟล์แล้ว')
    await dialog.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
    await expect(
      desktop.getByRole('button', { name: 'Shared name from phone · ตั้งค่าและข้อมูล', exact: true }),
    ).toBeVisible()

    const exportCurrent = async (page: typeof desktop) => {
      const modal = await settings(page)
      await settingsPart(modal, 'สำรอง')
      const downloading = page.waitForEvent('download')
      await modal.getByRole('button', { name: 'ส่งออกข้อมูล', exact: true }).click()
      const file = await downloading
      const data = JSON.parse(await readFile((await file.path())!, 'utf8'))
      await modal.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
      return data
    }
    const desktopBackup = await exportCurrent(desktop)
    const phoneBackup = await exportCurrent(phone)
    expect(desktopBackup.preferences.profilePhotoPosition).toBe(18)
    expect(phoneBackup.preferences.profilePhotoPosition).toBe(65)
    expect(desktopBackup.preferences.profilePhotoId).not.toBe(
      phoneBackup.preferences.profilePhotoId,
    )
    expect(desktopBackup.preferences.backgroundImages['overview-food']).toBeTruthy()
    expect(phoneBackup.preferences.backgroundImages).toEqual({})
    expect(desktopBackup.meals[0].photoId).toBe('local-only-lunch')
    expect(
      desktopBackup.photos.some(
        (photo: { id: string }) => photo.id === desktopBackup.preferences.profilePhotoId,
      ),
    ).toBe(true)
    await desktop.reload()
    await expect(desktop.locator('.cloud-status')).toContainText('ซิงก์กับ Cloud แล้ว')
    expect((await exportCurrent(desktop)).preferences.profilePhotoId).toBe(
      desktopBackup.preferences.profilePhotoId,
    )

    await phone.goto('http://127.0.0.1:5191/#journal')
    await phone.getByRole('button', { name: 'ทบทวนปี', exact: true }).click()
    await phone.getByRole('spinbutton', { name: 'ปีของสมุด' }).fill('2026')
    await phone.getByRole('spinbutton', { name: 'ปีของสมุด' }).press('Tab')
    await phone.getByLabel('รีวิวปีนี้', { exact: true }).fill('A reflection shared between my devices')
    await phone.getByLabel('สิ่งที่อยากทำในปีนี้', { exact: true }).fill('Read twelve books')
    await phone.getByRole('button', { name: 'เพิ่มเป้าหมายรายปี', exact: true }).click()
    await phone.getByRole('button', { name: 'บันทึกรีวิวและเป้าหมาย', exact: true }).click()
    await expect(phone.locator('.cloud-status')).toContainText('ซิงก์กับ Cloud แล้ว')
    await desktop.goto('http://127.0.0.1:5191/#journal')
    await desktop.getByRole('button', { name: 'ทบทวนปี', exact: true }).click()
    await desktop.getByRole('spinbutton', { name: 'ปีของสมุด' }).fill('2026')
    await desktop.getByRole('spinbutton', { name: 'ปีของสมุด' }).press('Tab')
    await expect(desktop.getByLabel('รีวิวปีนี้', { exact: true })).toHaveValue(
      'A reflection shared between my devices',
    )
    await desktop.getByRole('checkbox', { name: 'ทำ Read twelve books สำเร็จ', exact: true }).check()
    await desktop.getByRole('button', { name: 'บันทึกรีวิวและเป้าหมาย', exact: true }).click()
    await expect(
      phone.getByRole('checkbox', { name: 'ทำ Read twelve books สำเร็จ', exact: true }),
    ).toBeChecked()
    const records = await cloudRecords()
    const preferences = records.find((record) => record.kind === 'preferences')!.value
    expect(preferences.profilePhotoId).toBe('')
    expect(preferences.backgroundImages).toEqual({})
    expect(preferences.backgroundFrames).toEqual({})
    expect(records.find((record) => record.kind === 'meals')!.value.photoId).toBe('')
    expect(records.find((record) => record.kind === 'annualReviews')!.value.goals[0].done).toBe(
      true,
    )
    expect(storageRequests).toEqual([])
  } finally {
    await desktopContext.close()
    await phoneContext.close()
  }
})
