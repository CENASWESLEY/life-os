import { readFileSync } from 'node:fs'
export function ownerRules(path: string) {
  const rules = readFileSync(path, 'utf8')
  if (!/uid == '[^']+'/.test(rules)) throw new Error('Owner UID rule is missing')
  return rules.replace(/uid == '[^']+'/g, "uid == 'life-os-owner'")
}
