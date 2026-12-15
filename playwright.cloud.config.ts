import { defineConfig } from '@playwright/test'
const textOnly = process.env.LIFE_OS_TEST_TEXT_ONLY === 'true'
const origin = `http://127.0.0.1:${textOnly ? 5191 : 5190}`
const emulatorEnv = {
  VITE_FIREBASE_API_KEY: 'fake-api-key-for-emulator',
  VITE_FIREBASE_AUTH_DOMAIN: 'demo-life-os.firebaseapp.com',
  VITE_FIREBASE_PROJECT_ID: 'demo-life-os',
  VITE_FIREBASE_STORAGE_BUCKET: textOnly ? '' : 'demo-life-os.appspot.com',
  VITE_FIREBASE_APP_ID: '1:123456:web:emulator',
  VITE_FIREBASE_USE_EMULATORS: 'true',
}
export default defineConfig({
  testDir: './cloud-browser-tests',
  testMatch: textOnly ? 'text-only.spec.ts' : 'sync.spec.ts',
  globalSetup: './cloud-tests/setup-browser.ts',
  workers: 1,
  timeout: 120_000,
  use: {
    baseURL: `${origin}/`,
    browserName: 'chromium',
    channel: process.env.CI ? undefined : 'chrome',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npm run dev -- --port ${textOnly ? 5191 : 5190}`,
    url: `${origin}/`,
    reuseExistingServer: false,
    env: emulatorEnv,
  },
})
