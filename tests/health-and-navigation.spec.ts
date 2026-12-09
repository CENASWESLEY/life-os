import { setMotion } from './helpers'
import { fillField, settingsPart, showField } from './helpers'
import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-28T03:00:00Z') })
})

test('writes, persists, edits and deletes manual exercise sets without calorie inputs', async ({
  page,
}) => {
  await page.goto('/#exercise')
  await page.getByRole('button', { name: 'จดวิดพื้น 30 ครั้ง', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'บันทึกการออกกำลังกาย' })
  await expect(dialog.getByLabel('ชื่อกิจกรรม', { exact: true })).toHaveValue('วิดพื้น')
  await fillField(dialog, 'จำนวนครั้งในแต่ละเซ็ต', '30, 30, 30, 30')
  await expect(dialog.getByLabel('น้ำหนักที่ใช้คำนวณ (กก.)', { exact: true })).toHaveCount(0)
  await dialog.getByRole('button', { name: 'เก็บไว้', exact: true }).click()
  await expect(page.locator('.workout-row')).toHaveCount(1)
  await page.reload()
  await expect(page.locator('.pushup-total > strong')).toContainText('120')
  await page.locator('.workout-row').click()
  await fillField(dialog, 'ชื่อกิจกรรม', 'วิดพื้น')
  await fillField(dialog, 'จำนวนครั้งในแต่ละเซ็ต', '30, 25')
  await dialog.getByRole('button', { name: 'บันทึก', exact: true }).click()
  await expect(page.locator('.pushup-total > strong')).toContainText('55')
  await page.locator('.workout-row').click()
  await dialog.getByRole('button', { name: 'ลบรายการ', exact: true }).click()
  await dialog.getByRole('button', { name: 'ลบรายการนี้', exact: true }).click()
  await expect(page.locator('.workout-row')).toHaveCount(0)
})

test('stores a meal photo, exports it, and restores it after the image store is cleared', async ({
  page,
}, testInfo) => {
  await page.goto('/#food')
  await page.getByRole('button', { name: 'บันทึกอาหารมื้อแรก', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'บันทึกอาหาร', exact: true })
  await fillField(dialog, 'ชื่ออาหาร', 'ข้าวไข่เจียว')
  await fillField(dialog, 'แคลอรี (kcal)', '450')
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 160
    canvas.height = 120
    const context = canvas.getContext('2d')!
    context.fillStyle = '#bfa46c'
    context.fillRect(0, 0, 160, 120)
    return canvas.toDataURL('image/png').split(',')[1]
  })
  await dialog
    .locator('input[type=file]')
    .setInputFiles({ name: 'meal.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  await showField(dialog, dialog.getByAltText('ตัวอย่างรูปอาหารก่อนบันทึก'))
  await expect(dialog.getByAltText('ตัวอย่างรูปอาหารก่อนบันทึก')).toBeVisible()
  await dialog.getByRole('button', { name: 'เก็บไว้', exact: true }).click()
  await expect(page.getByAltText('อาหาร ข้าวไข่เจียว')).toBeVisible()
  await page.reload()
  await expect(page.getByAltText('อาหาร ข้าวไข่เจียว')).toBeVisible()
  expect(
    await page.evaluate(() => localStorage.getItem('life-os:data:v1')!.includes('data:image')),
  ).toBe(false)
  await page.getByRole('button', { name: 'สำรองข้อมูล', exact: true }).click()
  const settings = page.getByRole('dialog', { name: 'พื้นที่และข้อมูลของคุณ' })
  const downloadPromise = page.waitForEvent('download')
  await settingsPart(settings, 'สำรอง')
  await settings.getByRole('button', { name: 'ส่งออกข้อมูล', exact: true }).click()
  const download = await downloadPromise,
    path = testInfo.outputPath('with-photo.json')
  await download.saveAs(path)
  const backup = JSON.parse(await readFile(path, 'utf8'))
  expect(backup.photos).toHaveLength(1)
  expect(backup.photos[0].data).toMatch(/^data:image\/jpeg;base64,/)
  await settingsPart(settings, 'เริ่มใหม่')
  await settings.getByRole('button', { name: 'เริ่มพื้นที่ใหม่', exact: true }).click()
  await settings.getByRole('button', { name: 'ยืนยันล้างข้อมูลทั้งหมด', exact: true }).click()
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('life-os-photos', 1)
        request.onsuccess = () => {
          const db = request.result,
            tx = db.transaction('photos', 'readwrite')
          tx.objectStore('photos').clear()
          tx.oncomplete = () => {
            db.close()
            resolve()
          }
          tx.onerror = () => reject()
        }
      }),
  )
  await settingsPart(settings, 'นำเข้า')
  await settings.getByLabel('เลือกไฟล์สำรอง Life OS', { exact: true }).setInputFiles(path)
  await settings.getByRole('button', { name: 'ยืนยันแทนที่ข้อมูล', exact: true }).click()
  await expect(settings.locator('.import-confirmation')).toHaveCount(0)
  await settings.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
  await expect(page.getByAltText('อาหาร ข้าวไข่เจียว')).toBeVisible()
  await page.reload()
  await expect(page.getByAltText('อาหาร ข้าวไข่เจียว')).toBeVisible()
})

test('year calendar navigates years and drills down to a day', async ({ page }) => {
  await page.goto('/#calendar')
  await page.getByRole('button', { name: 'ปี', exact: true }).click()
  await expect(page.locator('.year-month').first()).toBeVisible()
  await page.getByRole('button', { name: 'ช่วงถัดไป', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'ปฏิทินรายปี 2027', exact: true })).toBeVisible()
  const november = page.getByRole('button', { name: 'เปิดเดือนพฤศจิกายน 2027', exact: true })
  while (!(await november.count()))
    await page.getByRole('button', { name: 'เดือน หน้าถัดไป', exact: true }).click()
  await november.click()
  await page.getByRole('button', { name: /^28 พฤศจิกายน 2027 / }).click()
  await expect(page.locator('.year-month')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: /28 พฤศจิกายน/ })).toBeVisible()
})

test('theme persists and menu supports keyboard focus and reduced motion', async ({ page }) => {
  await page.goto('/#overview')
  await page.getByRole('button', { name: 'เปลี่ยนเป็นธีมดำทอง', exact: true }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'gold')
  await expect(page.getByRole('button', { name: 'Supavit Mungmalee · ตั้งค่าและข้อมูล' })).toBeVisible()
  const trigger = page.getByRole('button', { name: 'เปิดเมนูหลัก', exact: true })
  await trigger.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('#life-navigation')).toHaveAttribute('data-instant', 'true')
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
  await page.keyboard.press('n')
  await expect(page.getByRole('dialog', { name: 'จดสิ่งที่นึกได้', exact: true })).toHaveAttribute(
    'data-instant',
    'true',
  )
  await page.keyboard.press('Escape')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(
    await page
      .locator('.ambient-ribbon')
      .first()
      .evaluate((element) => getComputedStyle(element).animationName),
  ).toBe('none')
  await setMotion(page, false)
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off')
})

test('opens an older backup without losing existing tasks', async ({ page }) => {
  await page.goto('/#today')
  await page.getByRole('button', { name: 'ลองข้อมูลตัวอย่าง', exact: true }).click()
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('life-os:data:v1')!)
    delete data.workouts
    delete data.meals
    delete data.preferences
    localStorage.setItem('life-os:data:v1', JSON.stringify(data))
  })
  await page.reload()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.locator('.studio-focus-right .task-title').first()).toBeVisible()
  await page.getByRole('button', { name: 'เปลี่ยนเป็นธีมดำทอง', exact: true }).click()
  const data = await page.evaluate(() => JSON.parse(localStorage.getItem('life-os:data:v1')!))
  expect(data.tasks).toHaveLength(6)
  expect(data.workouts).toEqual([])
  expect(data.meals).toEqual([])
})
