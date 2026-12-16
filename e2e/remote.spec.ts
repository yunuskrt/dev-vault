import path from 'node:path'

import type { Page } from '@playwright/test'

import { expect, test } from './fixtures'
import { clickSync, sidebar, visit } from './support/pages'
import type { TestVault } from './support/vault'

const makeBare = (vault: TestVault, name: string, from?: string): string => {
  const bare = path.join(path.dirname(vault.root), name)
  if (from) vault.git('clone', '--bare', from, bare)
  else vault.git('init', '--bare', bare)
  return bare
}

const dialog = (page: Page) =>
  page.getByRole('dialog', { name: 'Add a remote' })

const addRemote = async (page: Page, address: string): Promise<void> => {
  await dialog(page).getByRole('textbox', { name: 'Git address' }).fill(address)
  await dialog(page).getByRole('button', { name: 'Add the remote' }).click()
}

test('adds a remote from the Local only panel, then Sync pushes', async ({
  page,
  vault,
}) => {
  const remote = makeBare(vault, 'remote.git')

  await visit(page, '/')
  await expect(sidebar(page)).toContainText('Local only')
  await sidebar(page).getByRole('button', { name: 'Add remote' }).click()
  await addRemote(page, remote)

  await expect(page.getByText('Remote added')).toBeVisible()
  await expect(dialog(page)).toBeHidden()
  // The button that opened it is gone, so the focus goes to Sync
  await expect(
    sidebar(page).getByRole('button', { name: /^Sync with the remote/ }),
  ).toBeFocused()

  await clickSync(page)
  await expect(sidebar(page)).toContainText('Synced')
  expect(vault.git('--git-dir', remote, 'rev-parse', 'main')).toBe(
    vault.git('rev-parse', 'HEAD'),
  )
})

test('adds a remote from Settings, after one that has commits', async ({
  page,
  vault,
}) => {
  const full = makeBare(vault, 'full.git', vault.root)
  const empty = makeBare(vault, 'empty.git')

  await visit(page, '/settings')
  await expect(page.getByRole('main')).toContainText(vault.root)
  await page.getByRole('button', { name: 'Add a remote' }).click()
  await addRemote(page, full)

  const field = dialog(page).getByRole('textbox', { name: 'Git address' })
  await expect(dialog(page)).toContainText(/already has commits/)
  await expect(field).toBeFocused()
  await expect(field).toHaveAttribute('aria-invalid', 'true')
  expect(vault.git('remote')).toBe('')

  await addRemote(page, empty)

  await expect(dialog(page)).toBeHidden()
  await expect(page.getByRole('main')).toContainText(empty)
  await expect(page.getByRole('heading', { name: 'Vault' })).toBeFocused()
  expect(vault.git('remote', 'get-url', 'origin')).toBe(empty)
})

test('shows a remote in Settings without its login', async ({
  page,
  vault,
}) => {
  vault.git(
    'remote',
    'add',
    'origin',
    'https://someone:s3cret-token@git.example.com/vault.git',
  )

  await visit(page, '/settings')

  const main = page.getByRole('main')
  await expect(main).toContainText('https://***@git.example.com/vault.git')
  await expect(main).not.toContainText('s3cret')
  await expect(main).not.toContainText('someone')
  await expect(main.getByRole('button', { name: 'Add a remote' })).toBeHidden()
})
