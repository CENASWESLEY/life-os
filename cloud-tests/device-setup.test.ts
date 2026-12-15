import {
  copyFileSync,
  mkdtempSync,
  readFileSync,
  unlinkSync,
  rmdirSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const script = resolve('scripts/authorize-device.mjs')
let folder: string
const files = ['firestore.rules', 'storage.rules']
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'life-os-device-test-'))
  for (const file of files) copyFileSync(resolve(file), join(folder, file))
})
afterEach(() => {
  for (const file of files) unlinkSync(join(folder, file))
  rmdirSync(folder)
})
const run = (...args: string[]) =>
  spawnSync(process.execPath, [script, ...args], { cwd: folder, encoding: 'utf8' })
const read = (file: string) => readFileSync(join(folder, file), 'utf8')
describe('device authorization setup helper', () => {
  it('adds devices to both rules, avoids duplicate entries, and revokes only the selected device', () => {
    expect(run('device-A').status).toBe(0)
    expect(run('device-B').status).toBe(0)
    expect(run('device-A').status).toBe(0)
    for (const file of files) {
      expect(read(file)).not.toContain('REPLACE_WITH_DEVICE_UID')
      expect(read(file).match(/device-A/g)).toHaveLength(1)
      expect(read(file)).toContain('device-B')
    }
    expect(run('--remove', 'device-A').status).toBe(0)
    for (const file of files) {
      expect(read(file)).not.toContain('device-A')
      expect(read(file)).toContain('device-B')
    }
  })
  it('rejects invalid input and mismatched rules before writing either file', () => {
    const before = read('firestore.rules')
    expect(run("bad'uid").status).toBe(1)
    expect(read('firestore.rules')).toBe(before)
    writeFileSync(
      join(folder, 'storage.rules'),
      read('storage.rules').replace(
        /request\.auth\.uid in \[[\s\S]*?\]/,
        'request.auth.uid in ["different-device"]',
      ),
    )
    expect(read('storage.rules')).toContain('different-device')
    expect(run('device-A').status).not.toBe(0)
    expect(read('firestore.rules')).toBe(before)
  })
})
