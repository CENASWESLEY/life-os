import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { fillField } from '../tests/helpers'
import { settingsPart } from '../tests/helpers'
import { readFile } from 'node:fs/promises'
import { initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { ownerRules } from '../cloud-tests/owner-rules'

const approved = new Set<string>()
async function login(page: Page, authorize = true) {
  await page.goto('http://127.0.0.1:5190/#overview')
  let dialog = await settings(page)
  await expect(dialog.getByRole('button', { name: /เข้าสู่ระบบ|Google/ })).toHaveCount(0)
  await dialog.getByRole('button', { name: 'เชื่อม Cloud บนเครื่องนี้', exact: true }).click()
  await expect(page.locator('.cloud-status')).toContainText('Cloud ต้องการการตรวจสอบ')
  dialog = await settings(page)
  const uid = await dialog.locator('.cloud-account-id code').innerText()
  if (authorize) {
    approved.add(uid)
    const environment = await initializeTestEnvironment({
      projectId: 'demo-life-os',
      firestore: {
        host: '127.0.0.1',
        port: 8080,
        rules: ownerRules('firestore.rules', [...approved]),
      },
      storage: { host: '127.0.0.1', port: 9199, rules: ownerRules('storage.rules', [...approved]) },
    })
    await environment.cleanup()
    await dialog.getByRole('button', { name: 'ตรวจสิทธิ์และซิงก์อีกครั้ง', exact: true }).click()
    await expect(page.locator('.cloud-status')).toContainText('ซิงก์กับ Cloud แล้ว')
  }
  await dialog.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
  return uid
}
async function settings(page: Page) {
  await page.getByRole('button', { name: / · ตั้งค่าและข้อมูล$/ }).click()
  return page.getByRole('dialog')
}
test('two browser sessions share data, preserve offline work, and migrate without replacing local records', async ({
  browser,
}, testInfo) => {
  const a = await browser.newContext(),
    b = await browser.newContext()
  const phone = await a.newPage(),
    desktop = await b.newPage()
  const errors: string[] = []
  phone.on('pageerror', (error) => errors.push(error.message))
  desktop.on('pageerror', (error) => errors.push(error.message))
  try {
    await phone.goto('http://127.0.0.1:5190/#overview')
    await phone.getByRole('button', { name: 'ลองข้อมูลตัวอย่าง', exact: true }).click()
    const legacy = await phone.evaluate(() => localStorage.getItem('life-os:data:v1'))
    let dialog = await settings(phone)
    await dialog.getByRole('checkbox', { name: /นี่คือเครื่องส่วนตัว/ }).check()
    await dialog.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
    const phoneUID = await login(phone)
    await expect(phone.locator('.cloud-status')).toContainText('ซิงก์กับ Cloud แล้ว')
    await expect(phone.locator('.insight-peach .insight-tile-reading > strong')).toHaveText('0งาน')
    dialog = await settings(phone)
    await dialog.screenshot({ path: testInfo.outputPath('cloud-settings-desktop.png') })
    await phone.setViewportSize({ width: 390, height: 844 })
    await dialog.screenshot({ path: testInfo.outputPath('cloud-settings-mobile.png') })
    await phone.setViewportSize({ width: 1440, height: 900 })
    await dialog.getByRole('button', { name: 'นำข้อมูลในเครื่องขึ้น Cloud', exact: true }).click()
    await dialog.getByRole('button', { name: 'ยืนยันรวมข้อมูลเดิม', exact: true }).click()
    await expect(phone.locator('.cloud-status')).toContainText('ซิงก์กับ Cloud แล้ว')
    await dialog.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
    await expect(phone.locator('.insight-peach .insight-tile-reading > strong')).toHaveText('6งาน')
    expect(await phone.evaluate(() => localStorage.getItem('life-os:data:v1'))).toBe(legacy)

    const desktopUID = await login(desktop)
    expect(desktopUID).not.toBe(phoneUID)
    await expect(desktop.locator('.cloud-status')).toContainText('ซิงก์กับ Cloud แล้ว')
    await expect(desktop.locator('.insight-peach .insight-tile-reading > strong')).toHaveText(
      '6งาน',
    )
    await a.setOffline(true)
    await phone.getByRole('button', { name: 'จดเพิ่ม', exact: true }).first().click()
    dialog = phone.getByRole('dialog')
    await fillField(dialog, 'สิ่งที่ต้องทำ', 'จดจากมือถือขณะออฟไลน์')
    await dialog.getByRole('button', { name: 'เก็บไว้', exact: true }).click()
    await expect(phone.locator('.cloud-status')).toContainText('รอซิงก์ 1')
    await expect(desktop.locator('.insight-peach .insight-tile-reading > strong')).toHaveText(
      '6งาน',
    )
    await a.setOffline(false)
    await phone.reload()
    await expect(phone.locator('.cloud-status')).toContainText('ซิงก์กับ Cloud แล้ว')
    await expect(desktop.locator('.insight-peach .insight-tile-reading > strong')).toHaveText(
      '7งาน',
    )

    await desktop.goto('http://127.0.0.1:5190/#tasks')
    await desktop.getByRole('button', { name: 'รายการ', exact: true }).click()
    await desktop.getByRole('checkbox', { name: 'ทำ จดจากมือถือขณะออฟไลน์ เสร็จ', exact: true }).click()
    await expect(phone.locator('.insight-peach .insight-tile-reading > strong')).toHaveText('6งาน')
    expect(errors).toEqual([])
  } finally {
    await a.close()
    await b.close()
  }
})

test('a meal photo reaches the other device, exports in JSON, and stays private to its owner', async ({
  browser,
}) => {
  const first = await browser.newContext(),
    second = await browser.newContext(),
    other = await browser.newContext()
  const a = await first.newPage(),
    b = await second.newPage(),
    stranger = await other.newPage()
  try {
    await login(a)
    await expect(a.locator('.cloud-status')).toContainText('ซิงก์กับ Cloud แล้ว')
    const backup = await a.evaluate(async () => {
      // @ts-expect-error Vite transforms this app module for the browser.
      const { emptyData } = await import('/src/lib/model.ts')
      const data = emptyData()
      data.meals = [
        {
          id: 'cloud-test-meal',
          date:
            new Date().getFullYear() +
            '-' +
            String(new Date().getMonth() + 1).padStart(2, '0') +
            '-' +
            String(new Date().getDate()).padStart(2, '0'),
          title: 'มื้ออาหารจากมือถือ',
          mealType: 'lunch',
          calories: 500,
          photoId: 'cloud-test-photo',
          time: '12:30',
          notes: '',
          createdAt: new Date().toISOString(),
        },
      ]
      const canvas = document.createElement('canvas')
      canvas.width = 4
      canvas.height = 4
      canvas.getContext('2d')!.fillRect(0, 0, 4, 4)
      data.preferences.profileName = 'Cloud Journal Owner'
      data.preferences.profilePhotoId = 'cloud-profile-photo'
      data.preferences.backgroundImages = { 'overview-food': 'cloud-background-photo' }
      data.preferences.backgroundPositions = { 'overview-food': 65 }
      const heroSlots = [
        'overview-identity',
        'overview-identity-2',
        'overview-identity-3',
        'overview-identity-4',
        'overview-identity-5',
      ]
      data.preferences.backgroundFrames = {}
      heroSlots.forEach((slot, index) => {
        data.preferences.backgroundImages[slot] = `cloud-slide-${index}`
        data.preferences.backgroundFrames[slot] = { x: 30 + index, y: 65, zoom: 1.5 }
      })
      const now = new Date().toISOString()
      data.journal = [
        {
          id: `daily-${data.meals[0].date}`,
          date: data.meals[0].date,
          title: 'บันทึกจากเครื่องแรก',
          body: 'เรื่องราวที่ต้องไปถึงอีกเครื่อง',
          highlight: 'ได้เวลาเขียนอีกครั้ง',
          mood: 'good',
          createdAt: now,
          updatedAt: now,
        },
      ]
      return {
        ...data,
        photos: [
          'cloud-test-photo',
          'cloud-profile-photo',
          'cloud-background-photo',
          ...heroSlots.map((_, index) => `cloud-slide-${index}`),
        ].map((id) => ({
          id,
          data: canvas.toDataURL('image/png'),
        })),
      }
    })
    const dialog = await settings(a)
    await dialog.getByLabel('เลือกไฟล์สำรอง Life OS', { exact: true }).setInputFiles({
      name: 'cloud-photo.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(backup)),
    })
    await settingsPart(dialog, 'นำเข้า')
    await dialog.getByRole('button', { name: 'ยืนยันแทนที่ข้อมูล', exact: true }).click()
    await expect(a.locator('.cloud-status')).toContainText('ซิงก์กับ Cloud แล้ว')
    await login(b)
    await expect(b.locator('.cloud-status')).toContainText('ซิงก์กับ Cloud แล้ว')
    await b.goto('http://127.0.0.1:5190/#food')
    const photo = b.locator('img.journal-food-photo').first()
    await expect(photo).toBeVisible()
    await expect
      .poll(() => photo.evaluate((node) => (node as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0)
    const exportDialog = await settings(b)
    await settingsPart(exportDialog, 'สำรอง')
    const downloadPromise = b.waitForEvent('download')
    await exportDialog.getByRole('button', { name: 'ส่งออกข้อมูล', exact: true }).click()
    const download = await downloadPromise
    const exported = JSON.parse(await readFile((await download.path())!, 'utf8'))
    expect(exported.meals[0].id).toBe('cloud-test-meal')
    expect(exported.preferences.profileName).toBe('Cloud Journal Owner')
    expect(
      exported.photos.find((photo: { id: string }) => photo.id === 'cloud-test-photo').data,
    ).toContain('data:image/png;base64,')
    expect(
      exported.photos.find((photo: { id: string }) => photo.id === 'cloud-profile-photo').data,
    ).toContain('data:image/png;base64,')
    expect(exported.journal[0].body).toBe('เรื่องราวที่ต้องไปถึงอีกเครื่อง')
    expect(
      await b.evaluate(async (raw) => {
        // @ts-expect-error Vite serves the source module for this isolated test.
        const { readBackup } = await import('/src/lib/photos.ts')
        return readBackup(raw).photos.length
      }, JSON.stringify(exported)),
    ).toBe(8)
    expect(exported.preferences.backgroundFrames['overview-identity-5']).toEqual({
      x: 34,
      y: 65,
      zoom: 1.5,
    })
    await exportDialog.getByRole('button', { name: 'ปิดหน้าต่าง', exact: true }).click()
    const avatar = b.locator('.header-profile img')
    await expect(avatar).toHaveAttribute('src', /^blob:/)
    await b.goto('http://127.0.0.1:5190/#overview')
    await expect(b.locator('.hero-slide')).toHaveCount(5)
    await expect
      .poll(() => b.locator('.insight-rose .insight-background').getAttribute('src'))
      .toMatch(/^blob:/)
    await expect
      .poll(() =>
        b
          .locator('.insight-rose .insight-background')
          .evaluate((node) => getComputedStyle(node).objectPosition),
      )
      .toBe('50% 65%')
    await b.goto('http://127.0.0.1:5190/#journal')
    await expect(b.getByLabel('บันทึกประจำวัน', { exact: true })).toHaveValue('เรื่องราวที่ต้องไปถึงอีกเครื่อง')
    await login(stranger, false)
    await expect(stranger.locator('.cloud-status')).toContainText('Cloud ต้องการการตรวจสอบ')
    await expect(stranger.locator('.insight-rose .insight-tile-reading > strong')).toHaveText(
      '0รายการ',
    )
  } finally {
    await first.close()
    await second.close()
    await other.close()
  }
})
