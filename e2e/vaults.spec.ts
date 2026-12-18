import fs from 'node:fs'
import path from 'node:path'

import type { Page } from '@playwright/test'

import { expect, test } from './fixtures'
import { runDevvault } from './support/cli'
import { cardLink, openNewItem, sidebar, visit } from './support/pages'

// Empty, not left out: .env.local would then name the real vault
test.use({
  appEnv: async ({ vault }, provide) =>
    provide({ ...vault.env, DEVVAULT_PATH: '' }),
})

const SEEDED_NOTE = 'Docker networking notes'

const dashboard = (page: Page) =>
  page.getByRole('heading', { name: 'Dashboard', level: 1 })

const vaultList = (page: Page) => page.getByRole('region', { name: 'Vaults' })

const openVaultName = (page: Page, name: string) =>
  sidebar(page).getByRole('link', { name: `Vault: ${name}.`, exact: false })

const toast = (page: Page) => page.locator('[data-sonner-toast]')

// The seeded vault, then an empty one, which is open
const twoVaults = (vault: { root: string }, env: NodeJS.ProcessEnv) => {
  const second = path.join(path.dirname(vault.root), 'second')
  runDevvault(env, 'init', vault.root)
  runDevvault(env, 'init', second)
  return second
}

test('opens the other vault from Settings, and back from the palette', async ({
  page,
  vault,
  appEnv,
}) => {
  twoVaults(vault, appEnv)

  await visit(page, '/settings')
  await expect(openVaultName(page, 'second')).toBeVisible()
  await vaultList(page).getByRole('button', { name: 'Open vault' }).click()

  await expect(toast(page)).toContainText('Opened vault')
  await expect(dashboard(page)).toBeVisible()
  await expect(openVaultName(page, 'vault')).toBeVisible()
  await visit(page, '/items/note')
  await expect(cardLink(page, SEEDED_NOTE)).toBeVisible()

  await page.keyboard.press('ControlOrMeta+k')
  const palette = page.getByRole('dialog', { name: 'Command palette' })
  await palette.getByRole('combobox').fill('open vault')
  await expect(palette.getByRole('option')).toHaveText(['Open vault: second'])
  await page.keyboard.press('Enter')

  await expect(dashboard(page)).toBeVisible()
  await expect(openVaultName(page, 'second')).toBeVisible()
  await visit(page, '/items/note')
  await expect(cardLink(page, SEEDED_NOTE)).toHaveCount(0)
})

test('forgets a vault, whose folder stays', async ({ page, vault, appEnv }) => {
  twoVaults(vault, appEnv)

  await visit(page, '/settings')
  const list = vaultList(page)
  await list.getByRole('button', { name: 'Forget vault' }).click()
  const dialog = page.getByRole('alertdialog', { name: 'Forget vault?' })
  await expect(dialog).toContainText(vault.root)
  await dialog.getByRole('button', { name: 'Forget', exact: true }).click()

  await expect(toast(page)).toContainText('Its folder is still there.')
  await expect(list.getByRole('listitem')).toHaveCount(1)
  await expect(page.getByRole('heading', { name: 'Vaults' })).toBeFocused()
  expect(fs.existsSync(path.join(vault.root, 'notes'))).toBe(true)
  expect(runDevvault(appEnv, 'vaults')).not.toContain(vault.root)
})

test('adds a vault by creating it, from the palette', async ({
  page,
  vault,
  appEnv,
}) => {
  const second = twoVaults(vault, appEnv)
  const third = path.join(path.dirname(vault.root), 'third')

  await visit(page, '/')
  await page.keyboard.press('ControlOrMeta+k')
  const palette = page.getByRole('dialog', { name: 'Command palette' })
  await palette.getByRole('combobox').fill('add a vault')
  await page.keyboard.press('Enter')

  const dialog = page.getByRole('dialog', { name: 'Add a vault' })
  await dialog.getByRole('textbox', { name: 'Folder' }).fill(third)
  await dialog.getByRole('button', { name: 'Create the vault' }).click()

  await expect(toast(page)).toContainText('Opened the new vault')
  await expect(dashboard(page)).toBeVisible()
  await expect(openVaultName(page, 'third')).toBeVisible()
  expect(fs.existsSync(path.join(third, '.devvault/config.json'))).toBe(true)

  // The old ones stay listed, and a reload doesn't ask again
  await visit(page, '/settings')
  await expect(vaultList(page).getByRole('listitem')).toHaveCount(3)
  await expect(vaultList(page)).toContainText(second)
  await page.reload()
  await expect(dialog).toHaveCount(0)
})

test('Add a vault in the palette opens its dialog on Settings too', async ({
  page,
  vault,
  appEnv,
}) => {
  twoVaults(vault, appEnv)
  const addFromPalette = async () => {
    await page.keyboard.press('ControlOrMeta+k')
    const palette = page.getByRole('dialog', { name: 'Command palette' })
    await palette.getByRole('combobox').fill('add a vault')
    await page.keyboard.press('Enter')
  }
  const dialog = page.getByRole('dialog', { name: 'Add a vault' })

  await visit(page, '/settings')
  await addFromPalette()
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(/\/settings$/)

  // A second time, after the address went back to plain Settings
  await addFromPalette()
  await expect(dialog).toBeVisible()
})

test('a missing vault says so, and can only be forgotten', async ({
  page,
  vault,
  appEnv,
}) => {
  const gone = path.join(path.dirname(vault.root), 'gone')
  runDevvault(appEnv, 'init', gone)
  twoVaults(vault, appEnv)
  fs.rmSync(gone, { recursive: true })

  await visit(page, '/settings')
  const row = vaultList(page)
    .getByRole('listitem')
    .filter({ hasText: 'Folder missing' })
  await expect(row).toContainText('gone')
  await expect(row.getByRole('button', { name: 'Open gone' })).toBeDisabled()

  await row.getByRole('button', { name: 'Forget gone' }).click()
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Forget', exact: true })
    .click()
  await expect(vaultList(page).getByRole('listitem')).toHaveCount(2)
})

test('the setup screen offers the other vaults when the open one is gone', async ({
  page,
  vault,
  appEnv,
}) => {
  const second = twoVaults(vault, appEnv)
  fs.rmSync(second, { recursive: true })

  await page.goto('/')
  const others = page.getByRole('region', {
    name: 'Open another of your vaults',
  })
  await expect(others.getByRole('listitem')).toHaveCount(1)
  await others.getByRole('button', { name: 'Open vault' }).click()

  await expect(dashboard(page)).toBeVisible()
  await visit(page, '/items/note')
  await expect(cardLink(page, SEEDED_NOTE)).toBeVisible()
})

test('a page drawn for another vault reloads before it saves', async ({
  page,
  vault,
  appEnv,
}) => {
  const second = twoVaults(vault, appEnv)
  await visit(page, '/items/note')
  const form = await openNewItem(page, 'Note')
  await form.getByLabel('Title').fill('Meant for second')
  runDevvault(appEnv, 'use', 'vault')

  await form.getByRole('button', { name: 'Save' }).click()

  await expect(dashboard(page)).toBeVisible()
  await expect(openVaultName(page, 'vault')).toBeVisible()

  const files = (folder: string) =>
    fs.readdirSync(folder, { recursive: true }).join()
  expect(files(vault.root)).not.toContain('meant-for-second')
  expect(files(second)).not.toContain('meant-for-second')
})
