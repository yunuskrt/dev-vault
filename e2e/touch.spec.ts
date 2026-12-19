import type { Locator, Page } from '@playwright/test'

import { aiTest, expect } from './fixtures'
import {
  expectCommitClear,
  main,
  openCard,
  openNewItem,
  visit,
} from './support/pages'
import { runDevvault } from './support/cli'
import { controlsOf, sidewaysScrollers } from './support/touch'

const SNIPPET = 'useDebounce hook'
const WIDTHS = [375, 320]

type Place = {
  name: string
  // The fewest controls it has, so an empty page can't pass
  atLeast: number
  open: (page: Page) => Promise<Locator>
}

const PLACES: Place[] = [
  {
    name: 'the dashboard',
    atLeast: 30,
    open: async (page) => {
      await visit(page, '/')
      return page.locator('body')
    },
  },
  {
    name: 'a list',
    atLeast: 10,
    open: async (page) => {
      await visit(page, '/items/snippet')
      return page.locator('body')
    },
  },
  {
    name: 'the drawer',
    atLeast: 10,
    open: async (page) => {
      await visit(page, '/items/snippet')
      return openCard(page, SNIPPET)
    },
  },
  {
    name: 'the form of a snippet',
    atLeast: 10,
    open: async (page) => {
      await visit(page, '/items/snippet')
      return openNewItem(page, 'Snippet')
    },
  },
  {
    // With the Write and Preview tabs
    name: 'the form of a note',
    atLeast: 10,
    open: async (page) => {
      await visit(page, '/items/note')
      return openNewItem(page, 'Note')
    },
  },
  {
    name: 'the form of an image',
    atLeast: 8,
    open: async (page) => {
      await visit(page, '/items/image')
      return openNewItem(page, 'Image')
    },
  },
  {
    name: 'the menu of a collection',
    atLeast: 2,
    open: async (page) => {
      await visit(page, '/collections')
      await main(page)
        .getByRole('button', { name: 'Actions for React Patterns' })
        .tap()
      return page.getByRole('menu')
    },
  },
  {
    name: 'the list of types in the form',
    atLeast: 7,
    open: async (page) => {
      await visit(page, '/items/note')
      const form = await openNewItem(page, 'Note')
      await form.getByRole('combobox', { name: 'Type' }).tap()
      return page.getByRole('listbox')
    },
  },
]

// With a key, so the AI buttons are there too
for (const { name, atLeast, open } of PLACES) {
  for (const width of WIDTHS) {
    aiTest(`${name} fits a finger at ${width}px`, async ({ page, vault }) => {
      // So the drawer has its Commit button
      vault.setBody('notes/docker-networking-notes.md', 'Edited.')
      await page.setViewportSize({ width, height: 667 })
      const controls = await controlsOf(await open(page))

      expect(controls.length).toBeGreaterThanOrEqual(atLeast)
      expect(controls.filter(({ height }) => height < 44)).toEqual([])
      expect(controls.filter(({ outside }) => outside > 0)).toEqual([])
      expect(await sidewaysScrollers(page)).toEqual([])
    })
  }
}

aiTest.describe('with two vaults', () => {
  // Empty, not left out: .env.local would then name the real vault
  aiTest.use({
    appEnv: async ({ vault }, provide) =>
      provide({ ...vault.env, DEVVAULT_PATH: '' }),
  })

  for (const width of WIDTHS) {
    aiTest(
      `the list of vaults fits a finger at ${width}px`,
      async ({ page, vault, appEnv }) => {
        runDevvault(appEnv, 'init', vault.root)
        runDevvault(appEnv, 'init', `${vault.root}-with-a-long-folder-name`)
        await page.setViewportSize({ width, height: 667 })
        await visit(page, '/settings')
        // Its stand-in scrolls sideways, as code may, until the editor loads
        await page.locator('.cm-editor').waitFor()
        const controls = await controlsOf(
          page.getByRole('region', { name: 'Vaults' }),
        )

        // Add a vault, then Open and Forget
        expect(controls.map(({ name }) => name)).toEqual([
          'Add a vault',
          'Open vault',
          'Forget vault',
        ])
        expect(controls.filter(({ height }) => height < 44)).toEqual([])
        expect(controls.filter(({ outside }) => outside > 0)).toEqual([])
        expect(await sidewaysScrollers(page)).toEqual([])
      },
    )
  }
})

aiTest('the button in a toast fits a finger', async ({ page }) => {
  await visit(page, '/items/note')
  const form = await openNewItem(page, 'Note')
  await form.getByLabel('Title').fill('Redis eviction')
  await form.getByRole('button', { name: 'Save' }).tap()

  const toast = page.locator('[data-sonner-toast]')
  await expect(toast).toContainText('Created "Redis eviction"')
  const controls = await controlsOf(toast)
  expect(controls.map(({ name }) => name)).toEqual(['Open'])
  expect(controls[0].height).toBeGreaterThanOrEqual(44)
})

aiTest('a switch fits a finger', async ({ page }) => {
  await visit(page, '/settings')
  const wrapping = page.getByRole('switch')
  await wrapping.scrollIntoViewIfNeeded()

  // Not a tap: Chromium moves one to the nearest control
  const hits = await wrapping.evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect()
    return [-21, 0, 21].map((offset) =>
      element.contains(
        document.elementFromPoint(x + width / 2, y + height / 2 + offset),
      ),
    )
  })
  expect(hits).toEqual([true, true, true])
})

aiTest('a toast stays clear of Commit', async ({ page, vault, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  vault.setBody('notes/docker-networking-notes.md', 'Edited.')
  await visit(page, '/items/snippet')
  const opened = await openCard(page, SNIPPET)

  await opened.getByRole('button', { name: 'Copy' }).first().tap()
  await expect(page.getByText('Content Copied To The Clipboard')).toBeVisible()
  await expectCommitClear(opened)
})
