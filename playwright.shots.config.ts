import { defineConfig, devices } from '@playwright/test'

// The website's screenshots: npm run site:screenshots
export default defineConfig({
  testDir: 'site-shots',
  testMatch: '*.shots.ts',
  // One app at a time, so a real AI answer never races another shot
  workers: 1,
  // A real AI answer can take most of a minute
  timeout: 180_000,
  expect: { timeout: 120_000 },
  reporter: [['list']],
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 800 },
        deviceScaleFactor: 2,
        colorScheme: 'dark',
      },
    },
  ],
})
