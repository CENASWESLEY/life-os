import { defineConfig } from '@playwright/test'
const emulatorEnv = {
  VITE_FIREBASE_API_KEY: 'fake-api-key-for-emulator',
  VITE_FIREBASE_AUTH_DOMAIN: 'demo-life-os.firebaseapp.com',
  VITE_FIREBASE_PROJECT_ID: 'demo-life-os',
  VITE_FIREBASE_STORAGE_BUCKET: 'demo-life-os.appspot.com',
  VITE_FIREBASE_APP_ID: '1:123456:web:emulator',
  VITE_FIREBASE_USE_EMULATORS: 'true',
}
export default defineConfig({
  testDir: './cloud-browser-tests',
  globalSetup: './cloud-tests/setup-browser.ts',
  workers: 1,
  timeout: 120_000,
  use: {
    baseURL: 'http://127.0.0.1:5190/',
    browserName: 'chromium',
    channel: process.env.CI ? undefined : 'chrome',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'npm run dev -- --port 5190',
      url: 'http://127.0.0.1:5190/',
      reuseExistingServer: false,
      env: emulatorEnv,
    },
    {
      command: 'npm run dev -- --port 5191',
      url: 'http://127.0.0.1:5191/',
      reuseExistingServer: false,
      env: { ...emulatorEnv, VITE_FIREBASE_STORAGE_BUCKET: '' },
    },
  ],
})
