import { expect, test as base } from '@playwright/test'

import { startApp, type RunningApp } from './support/app'
import { startRefusingServer, type RefusingServer } from './support/login'
import {
  makeOther,
  makeVault,
  type Checkout,
  type TestVault,
} from './support/vault'

type Fixtures = {
  vault: TestVault
  // Gives the vault a remote, and is a second clone of it
  other: Checkout
  // A Git server that refuses every login
  refusingServer: RefusingServer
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

  other: async ({ vault }, provide) => provide(makeOther(vault)),

  refusingServer: async ({}, provide) => {
    const server = await startRefusingServer()
    await provide(server)
    await server.stop()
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
