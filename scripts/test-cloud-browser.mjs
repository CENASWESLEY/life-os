import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

// Run the two configurations sequentially so each Vite server owns the project lock.
const playwright = fileURLToPath(
  new URL('../node_modules/@playwright/test/cli.js', import.meta.url),
)
for (const textOnly of [false, true]) {
  const result = spawnSync(
    process.execPath,
    [playwright, 'test', '--config', 'playwright.cloud.config.ts'],
    {
      stdio: 'inherit',
      env: { ...process.env, LIFE_OS_TEST_TEXT_ONLY: String(textOnly) },
    },
  )
  if (result.error) {
    console.error(result.error.message)
    process.exit(1)
  }
  if (result.status !== 0) process.exit(result.status ?? 1)
}
