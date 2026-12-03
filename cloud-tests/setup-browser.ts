import { ownerRules } from './owner-rules'
import { initializeTestEnvironment } from '@firebase/rules-unit-testing'
export default async function setup() {
  const environment = await initializeTestEnvironment({
    projectId: 'demo-life-os',
    firestore: { host: '127.0.0.1', port: 8080, rules: ownerRules('firestore.rules', []) },
    storage: { host: '127.0.0.1', port: 9199, rules: ownerRules('storage.rules', []) },
  })
  await environment.clearFirestore()
  await environment.clearStorage()
  await environment.cleanup()
}
