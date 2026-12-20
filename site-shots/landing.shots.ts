import fs from 'node:fs'
import path from 'node:path'

import type { Locator, Page } from '@playwright/test'

import { expect, test as base } from '../e2e/fixtures'
import { runDevvault } from '../e2e/support/cli'
import { PROJECT_ROOT } from '../e2e/support/environment'
import { clickSync, openCard, sidebar, visit } from '../e2e/support/pages'
import type { Checkout } from '../e2e/support/vault'

const OUT = path.join(PROJECT_ROOT, 'site/src/assets/screenshots')

const SNIPPET = 'useDebounce hook'
const PROMPT = 'Code review assistant'
const DOCKER = 'notes/docker-networking-notes.md'
const MONGO = 'notes/mongodb-index-strategy.md'

type Shot =
  | 'dashboard'
  | 'ai-suggestions'
  | 'ai-explain'
  | 'ai-optimize'
  | 'git-changes'
  | 'git-conflict'
  | 'palette'
  | 'vaults'
  | 'opengraph-image'

type Shots = {
  // Kept in memory, and written only once the shot has passed
  shoot: (name: Shot) => Promise<void>
}

const test = base.extend<Shots>({
  shoot: async ({ page, consoleErrors }, provide, testInfo) => {
    const taken = new Map<Shot, Buffer>()
    await provide(async (name) => {
      await page.mouse.move(0, 0)
      const png = await page.screenshot({
        animations: 'disabled',
        caret: 'hide',
      })
      taken.set(name, png)
    })

    if (testInfo.status !== testInfo.expectedStatus) return
    if (consoleErrors.length > 0) return
    fs.mkdirSync(OUT, { recursive: true })
    for (const [name, png] of taken) {
      fs.writeFileSync(path.join(OUT, `${name}.png`), png)
    }
  },
})

// From the shell only: the test environment drops every OPENAI_ variable
const KEY = process.env.OPENAI_API_KEY?.trim() ?? ''

const aiShot = test.extend({
  // An empty base URL is no base URL, so the app asks OpenAI itself
  appEnv: async ({ vault }, provide) =>
    provide({ ...vault.env, OPENAI_API_KEY: KEY, OPENAI_BASE_URL: '' }),
})

const aiSection = (parent: Locator): Locator =>
  parent.getByRole('region', { name: 'AI', exact: true })

const openAi = async (page: Page, type: string, title: string) => {
  await visit(page, `/items/${type}`)
  return aiSection(await openCard(page, title))
}

const NO_KEY = 'Set OPENAI_API_KEY to take the AI shots.'

// The Markdown view loads on demand, behind a skeleton
const expectFormatted = async (answer: Locator) => {
  await expect(answer.getByRole('status', { name: 'Loading' })).toHaveCount(0)
  await expect(answer.locator('p, li').first()).toBeVisible()
}

const scrollTo = (part: Locator, block: 'start' | 'end') =>
  part.evaluate((element, at) => element.scrollIntoView({ block: at }), block)

test('dashboard', async ({ page, shoot }) => {
  await visit(page, '/')
  await expect(
    page.getByRole('heading', { name: 'Dashboard', level: 1 }),
  ).toBeVisible()
  await shoot('dashboard')
})

test.describe('shared image', () => {
  // The size that Open Graph and X show, at one pixel to a point
  test.use({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })

  test('dashboard', async ({ page, shoot }) => {
    await visit(page, '/')
    await expect(
      page.getByRole('heading', { name: 'Dashboard', level: 1 }),
    ).toBeVisible()
    await shoot('opengraph-image')
  })
})

aiShot.describe('AI', () => {
  aiShot.skip(!KEY, NO_KEY)

  aiShot('suggestions', async ({ page, shoot }) => {
    const ai = await openAi(page, 'snippet', SNIPPET)
    await ai.getByRole('button', { name: 'Suggest tags' }).click()
    await expect(ai.getByRole('list', { name: 'Suggested tags' })).toBeVisible()
    await ai.getByRole('button', { name: 'Summarize' }).click()
    await expect(
      ai.getByRole('button', { name: 'Use suggested' }),
    ).toBeVisible()
    await scrollTo(ai, 'end')
    await shoot('ai-suggestions')
  })

  aiShot('explain', async ({ page, shoot }) => {
    const ai = await openAi(page, 'snippet', SNIPPET)
    await ai.getByRole('button', { name: 'Explain' }).click()
    const answer = ai.getByRole('region', { name: 'Explanation', exact: true })
    await expectFormatted(answer)
    await scrollTo(ai, 'start')
    await shoot('ai-explain')
  })

  aiShot('optimize', async ({ page, shoot }) => {
    const ai = await openAi(page, 'prompt', PROMPT)
    await ai.getByRole('button', { name: 'Optimize', exact: true }).click()
    await expect(ai.getByRole('button', { name: 'Use this' })).toBeVisible()
    await shoot('ai-optimize')
  })
})

test('git changes', async ({ page, vault, shoot }) => {
  vault.setBody(
    DOCKER,
    'Bridge, host and overlay networks, and when to use each.',
  )
  vault.setBody(
    MONGO,
    'Compound indexes follow the equality, sort, range rule.',
  )
  await visit(page, '/items/note')
  const commit = sidebar(page).getByRole('button', { name: /^Commit changes/ })
  await expect(commit).toHaveText('2 uncommitted')
  await shoot('git-changes')
})

const pushFromOther = (other: Checkout) => {
  other.setBody(DOCKER, 'Written on the other computer.')
  other.commitAll('Edit on the other computer')
  other.git('push')
}

test('git conflict', async ({ page, vault, other, shoot }) => {
  pushFromOther(other)
  vault.setBody(DOCKER, 'Written on this computer.')
  vault.commitAll('Edit on this computer')
  await visit(page, '/items/note')
  await clickSync(page)

  await sidebar(page)
    .getByRole('button', { name: /^Rebase paused/ })
    .click()
  const dialog = page.getByRole('dialog', { name: 'Resolve conflicts' })
  await expect(dialog.getByRole('listitem')).toHaveCount(1)
  await shoot('git-conflict')
})

test('palette', async ({ page, shoot }) => {
  await visit(page, '/')
  await page.keyboard.press('ControlOrMeta+k')
  const palette = page.getByRole('dialog', { name: 'Command palette' })
  await palette.getByRole('combobox').fill('docker')
  await expect(palette.getByRole('option').first()).toBeVisible()
  await shoot('palette')
})

test.describe('several vaults', () => {
  // Empty, not left out: .env.local would then name the real vault
  test.use({
    appEnv: async ({ vault }, provide) =>
      provide({
        ...vault.env,
        DEVVAULT_PATH: '',
        // So the list shows ~/vault, not a temp folder; Git has its own config
        HOME: path.dirname(vault.root),
      }),
  })

  test('vaults', async ({ page, vault, appEnv, shoot }) => {
    const work = path.join(path.dirname(vault.root), 'work')
    runDevvault(appEnv, 'init', work)
    runDevvault(appEnv, 'init', vault.root)

    await visit(page, '/settings')
    const list = page.getByRole('region', { name: 'Vaults' })
    await expect(list.getByRole('button', { name: 'Open work' })).toBeVisible()
    await list.scrollIntoViewIfNeeded()
    await shoot('vaults')
  })
})
