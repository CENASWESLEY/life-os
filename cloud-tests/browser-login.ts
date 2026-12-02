import { signInWithCustomToken } from 'firebase/auth'
import { configureAuthPersistence, getRuntime } from '../src/lib/cloud/firebase-client'

// Only the dev server serves this fixture; it is never imported by the app build.
export async function loginEmulator(token: string) {
  if (!import.meta.env.DEV || import.meta.env.VITE_FIREBASE_USE_EMULATORS !== 'true')
    throw new Error('Emulator login is development-only')
  await configureAuthPersistence(localStorage.getItem('life-os:cloud:trusted-device') === 'true')
  await signInWithCustomToken(getRuntime().auth, token)
}
