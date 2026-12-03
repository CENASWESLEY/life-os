import { readFileSync, writeFileSync, renameSync, existsSync, unlinkSync } from 'node:fs'
import { resolve } from 'node:path'
import { randomUUID } from 'node:crypto'

const args = process.argv.slice(2)
const revoke = args[0] === '--remove'
const uid = revoke ? args[1] : args[0]
if (
  args.length !== (revoke ? 2 : 1) ||
  !uid ||
  !/^[A-Za-z0-9_-]{1,128}$/.test(uid) ||
  uid.startsWith('REPLACE_')
) {
  console.error('Usage: node scripts/authorize-device.mjs [--remove] FIREBASE_DEVICE_UID')
  process.exit(1)
}
const pattern = /request\.auth\.uid in \[([\s\S]*?)\]/
const files = ['firestore.rules', 'storage.rules'].map((name) => {
  const path = resolve(name),
    source = readFileSync(path, 'utf8'),
    match = source.match(pattern)
  if (!match) throw new Error(`Device allowlist missing in ${name}`)
  const devices = [...match[1].matchAll(/['"]([A-Za-z0-9_-]+)['"]/g)]
    .map((item) => item[1])
    .filter((value) => !value.startsWith('REPLACE_'))
    .sort()
  return { path, source, devices }
})
if (JSON.stringify(files[0].devices) !== JSON.stringify(files[1].devices))
  throw new Error('Firestore and Storage allowlists differ. Reconcile them before continuing.')
const devices = new Set(files[0].devices)
if (revoke) devices.delete(uid)
else devices.add(uid)
const list = [...devices].sort()
const temporary = []
try {
  for (const file of files) {
    const temp = `${file.path}.${randomUUID()}.tmp`
    writeFileSync(
      temp,
      file.source.replace(pattern, `request.auth.uid in ${JSON.stringify(list)}`),
      { flag: 'wx' },
    )
    temporary.push({ temp, path: file.path })
  }
  for (const file of temporary) renameSync(file.temp, file.path)
} finally {
  for (const file of temporary) if (existsSync(file.temp)) unlinkSync(file.temp)
}
console.log(
  `${revoke ? 'Removed' : 'Approved'} device in local rules. ${list.length} device(s) allowed. Deploy these rules to your Firebase project to apply the change.`,
)
