import { expect, it } from 'vitest'
import { readFirebaseConfig } from './config'
it('allows text sync without Storage, but requires the web app identity', () => {
  const config = readFirebaseConfig({
    VITE_FIREBASE_API_KEY: 'web-key',
    VITE_FIREBASE_AUTH_DOMAIN: 'test.firebaseapp.com',
    VITE_FIREBASE_PROJECT_ID: 'test-project',
    VITE_FIREBASE_APP_ID: 'app',
  })
  expect(config.missing).toEqual([])
  expect(config.config?.storageBucket).toBe('')
  expect(readFirebaseConfig({}).config).toBeNull()
})
