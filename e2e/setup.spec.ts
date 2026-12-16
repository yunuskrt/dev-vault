import fs from 'node:fs'
import path from 'node:path'

import type { Page } from '@playwright/test'

import { expect, test } from './fixtures'
import { cardLink, visit } from './support/pages'
import { makeOther } from './support/vault'

// Empty, not left out: .env.local would then name the real vault
test.use({
  appEnv: async ({ vault }, provide) =>
    provide({ ...vault.env, DEVVAULT_PATH: '' }),
})

const dashboard = (page: Page) =>
  page.getByRole('heading', { name: 'Dashboard', level: 1 })

test('creates a vault from the setup screen, which then opens', async ({
  page,
  vault,
}) => {
  const folder = path.join(path.dirname(vault.root), 'made-in-the-app')

  await page.goto('/')
  await expect(
    page.getByRole('heading', { name: 'No vault configured' }),
  ).toBeVisible()
  await page.getByRole('textbox', { name: 'Folder' }).fill(folder)
  await page.getByRole('button', { name: 'Create the vault' }).click()

  await expect(dashboard(page)).toBeVisible()
  expect(fs.existsSync(path.join(folder, '.devvault/config.json'))).toBe(true)
})

test('opens a vault that was made, when its remote is refused', async ({
  page,
  vault,
}) => {
  makeOther(vault)
  const remote = path.join(path.dirname(vault.root), 'remote.git')
  const folder = path.join(path.dirname(vault.root), 'made-without-remote')

  await page.goto('/')
  await page.getByRole('textbox', { name: 'Folder' }).fill(folder)
  await page.getByRole('textbox', { name: /Git address/ }).fill(remote)
  await page.getByRole('button', { name: 'Create the vault' }).click()

  await expect(page.getByText(/already has commits/)).toBeVisible()
  await page.getByRole('button', { name: 'Open the vault without it' }).click()

  await expect(dashboard(page)).toBeVisible()
  expect(fs.existsSync(path.join(folder, '.devvault/config.json'))).toBe(true)
})

test('clones a vault from a Git address', async ({ page, vault }) => {
  makeOther(vault)
  const remote = path.join(path.dirname(vault.root), 'remote.git')
  const folder = path.join(path.dirname(vault.root), 'cloned-in-the-app')

  await page.goto('/')
  await page.getByRole('tab', { name: 'Clone' }).click()
  await page
    .getByRole('textbox', { name: 'Git address', exact: true })
    .fill(remote)
  await page.getByRole('textbox', { name: 'Folder' }).fill(folder)
  await page.getByRole('button', { name: 'Clone the vault' }).click()

  await expect(dashboard(page)).toBeVisible()
  await visit(page, '/items/note')
  await expect(cardLink(page, 'Docker networking notes')).toBeVisible()
  expect(fs.existsSync(path.join(folder, '.git'))).toBe(true)
})

test('says why a folder is refused, at the folder', async ({ page, vault }) => {
  const empty = path.join(path.dirname(vault.root), 'empty')
  fs.mkdirSync(empty)

  await page.goto('/')
  await page.getByRole('tab', { name: 'Use a folder' }).click()
  const field = page.getByRole('textbox', { name: 'Folder' })
  await field.fill(empty)
  await page.getByRole('button', { name: 'Use this vault' }).click()

  await expect(
    page.getByText('There is no vault in that folder.'),
  ).toBeVisible()
  await expect(field).toBeFocused()
  await expect(field).toHaveAttribute('aria-invalid', 'true')
})

test('offers a vault that is there when asked to create one', async ({
  page,
  vault,
}) => {
  await page.goto('/')
  const field = page.getByRole('textbox', { name: 'Folder' })
  await field.fill(vault.root)
  await field.blur()

  await expect(page.getByText(/That folder is a vault already/)).toBeVisible()
  await page.getByRole('button', { name: 'Use this vault' }).click()

  await expect(dashboard(page)).toBeVisible()
})
