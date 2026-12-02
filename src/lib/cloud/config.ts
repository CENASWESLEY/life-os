export type FirebaseConfig = {
  apiKey: string
  authDomain: string
  projectId: string
  storageBucket: string
  appId: string
}
const fields = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'appId'] as const
const variables = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_APP_ID',
] as const
export function readFirebaseConfig(env: Record<string, unknown>): {
  config: FirebaseConfig | null
  missing: string[]
} {
  const missing = variables.filter(
    (name) => typeof env[name] !== 'string' || !(env[name] as string).trim(),
  )
  if (missing.length) return { config: null, missing }
  return {
    config: Object.fromEntries(
      fields.map((field, i) => [field, (env[variables[i]] as string).trim()]),
    ) as FirebaseConfig,
    missing: [],
  }
}
export const firebaseConfiguration = readFirebaseConfig(import.meta.env)
