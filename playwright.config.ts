import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  // Every test has its own vault and server, so the order never matters
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: 'touch.spec.ts',
    },
    {
      name: 'touch',
      use: { ...devices['Pixel 7'], viewport: { width: 375, height: 667 } },
      testMatch: 'touch.spec.ts',
    },
  ],
})
