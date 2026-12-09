import { readFileSync } from 'node:fs'
export function ownerRules(path: string, devices = ['life-os-owner', 'life-os-device-b']) {
  const rules = readFileSync(path, 'utf8')
  if (!/request\.auth\.uid in \[[\s\S]*?\]/.test(rules))
    throw new Error('Device allowlist rule is missing')
  return rules.replace(
    /request\.auth\.uid in \[[\s\S]*?\]/g,
    `request.auth.uid in ${JSON.stringify(devices)}`,
  )
}
