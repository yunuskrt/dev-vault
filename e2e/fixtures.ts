import { expect, test as base } from '@playwright/test'

import { startApp, type RunningApp } from './support/app'
import { makeVault, type TestVault } from './support/vault'

type Fixtures = {
  vault: TestVault
  app: RunningApp
  // A test that causes an error on purpose takes it out of the list
  consoleErrors: string[]
}

export const test = base.extend<Fixtures>({
  vault: async ({}, provide) => {
    const vault = makeVault()
    await provide(vault)
    vault.remove()
  },

  app: async ({ vault }, provide, testInfo) => {
    const app = await startApp(vault.env)
    await provide(app)
    await app.stop()

    if (testInfo.status !== testInfo.expectedStatus) {
      await testInfo.attach('server log', { body: app.log() })
    }
  },

  baseURL: async ({ app }, provide) => provide(app.url),

  consoleErrors: async ({}, provide) => provide([]),

  page: async ({ page, consoleErrors }, provide) => {
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text())
    })
    page.on('pageerror', (error) => consoleErrors.push(String(error)))

    await provide(page)

    expect(consoleErrors, 'errors in the browser console').toEqual([])
  },
})

export { expect }
