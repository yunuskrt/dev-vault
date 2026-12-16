import { defineConfig } from '@playwright/test'

import type { SlowOption } from './e2e/fixtures'
import config from './playwright.config'

// Only the tests that really wait, which the normal run skips
export default defineConfig<SlowOption>(config, {
  testMatch: 'ai-timeout.spec.ts',
  use: { isSlowRun: true },
})
