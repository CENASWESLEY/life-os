import { defineConfig } from '@playwright/test'

const deployedURL = process.env.PAGES_TEST_URL

export default defineConfig({
  testDir: './deployment-tests',
  workers: 1,
  retries: 0,
  timeout: 30_000,
  use: {
    baseURL: deployedURL || 'http://127.0.0.1:4180/life-os/',
    browserName: 'chromium',
    channel: process.env.CI ? undefined : 'chrome',
    viewport: { width: 1440, height: 900 },
    timezoneId: 'Asia/Bangkok',
    trace: 'retain-on-failure',
  },
  webServer: deployedURL
    ? undefined
    : {
        command: 'npm run preview -- --base=/life-os/ --port 4180',
        url: 'http://127.0.0.1:4180/life-os/',
        reuseExistingServer: false,
      },
})
