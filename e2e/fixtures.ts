import { expect, test as base } from '@playwright/test'

import { startFakeOpenAi, type FakeOpenAi } from '@scripts/fake-openai'

import { startApp, type RunningApp } from './support/app'
import { startRefusingServer, type RefusingServer } from './support/login'
import {
  makeOther,
  makeVault,
  type Checkout,
  type TestVault,
} from './support/vault'

// Set by playwright.slow.config.ts
export type SlowOption = { isSlowRun: boolean }

type Fixtures = {
  vault: TestVault
  // Gives the vault a remote, and is a second clone of it
  other: Checkout
  // A Git server that refuses every login
  refusingServer: RefusingServer
  // What the app is started with
  appEnv: NodeJS.ProcessEnv
  app: RunningApp
  // A test that causes an error on purpose takes it out of the list
  consoleErrors: string[]
}

export const test = base.extend<Fixtures & SlowOption>({
  isSlowRun: [false, { option: true }],

  vault: async ({}, provide) => {
    const vault = await makeVault()
    await provide(vault)
    await vault.remove()
  },

  other: async ({ vault }, provide) => provide(makeOther(vault)),

  refusingServer: async ({}, provide) => {
    const server = await startRefusingServer()
    await provide(server)
    await server.stop()
  },

  appEnv: async ({ vault }, provide) => provide(vault.env),

  app: async ({ appEnv }, provide, testInfo) => {
    const app = await startApp(appEnv)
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

type AiFixtures = {
  // Answers in place of OpenAI, at first with a good answer
  openAi: FakeOpenAi
}

// With a key, so the AI features are on
export const aiTest = test.extend<AiFixtures>({
  openAi: async ({}, provide) => {
    const openAi = await startFakeOpenAi()
    await provide(openAi)
    await openAi.stop()
  },

  appEnv: async ({ vault, openAi }, provide) =>
    provide({
      ...vault.env,
      OPENAI_API_KEY: 'sk-fake-for-tests',
      OPENAI_BASE_URL: openAi.url,
    }),
})

export { expect }
