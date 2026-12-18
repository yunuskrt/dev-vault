import fs from 'node:fs'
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

// A repository with a history of its own
const makeProject = (vault: TestVault): string => {
  const project = makeBare(vault, 'project.git')
  const tree = vault.git('--git-dir', project, 'write-tree')
  const commit = vault.git(
    '--git-dir',
    project,
    'commit-tree',
    tree,
    '-m',
    'Another project',
  )
  vault.git('--git-dir', project, 'update-ref', 'refs/heads/main', commit)
  return project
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
  const full = makeProject(vault)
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
  await expect(
    page.getByRole('heading', { name: 'Vault', exact: true }),
  ).toBeFocused()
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

test('changes to the moved repository, after another project', async ({
  page,
  vault,
}) => {
  const old = makeBare(vault, 'old.git')
  vault.git('remote', 'add', 'origin', old)
  vault.git('push', '--set-upstream', 'origin', 'main')
  const moved = makeBare(vault, 'moved.git', old)
  fs.renameSync(old, `${old}.gone`)
  vault.git('commit', '--allow-empty', '--message', 'Not pushed yet')
  const change = page.getByRole('dialog', { name: 'Change the remote' })
  const send = async (address: string): Promise<void> => {
    await change.getByRole('textbox', { name: 'Git address' }).fill(address)
    await change.getByRole('button', { name: 'Change the remote' }).click()
  }

  await visit(page, '/settings')
  const button = page.getByRole('button', { name: 'Change the remote' })
  await button.click()
  await expect(change).toContainText("The old repository isn't deleted")
  await send(makeProject(vault))
  await expect(change).toContainText(/aren't from this vault/)
  expect(vault.git('remote', 'get-url', 'origin')).toBe(old)

  await send(moved)

  await expect(change).toBeHidden()
  await expect(button).toBeFocused()
  await expect(page.getByRole('main')).toContainText(moved)
  await clickSync(page)
  await expect(page.getByText('Pushed 1 commit')).toBeVisible()
  expect(vault.git('--git-dir', moved, 'rev-parse', 'main')).toBe(
    vault.git('rev-parse', 'HEAD'),
  )
})

test('names the other remote that Sync uses after Remove', async ({
  page,
  vault,
}) => {
  const other = makeBare(vault, 'other.git')
  vault.git('remote', 'add', 'origin', makeBare(vault, 'remote.git'))
  vault.git('remote', 'add', 'other', other)
  const confirm = page.getByRole('alertdialog', { name: 'Remove the remote?' })

  await visit(page, '/settings')
  const button = page.getByRole('button', { name: 'Remove the remote' })
  await button.click()
  await expect(confirm).toContainText(other)
  await expect(confirm).not.toContainText('Sync is off')
  await confirm.getByRole('button', { name: 'Remove' }).click()

  await expect(page.getByText('Sync now uses your other remote')).toBeVisible()
  await expect(page.getByRole('main')).toContainText(other)
  await expect(
    page.getByRole('heading', { name: 'Vault', exact: true }),
  ).toBeFocused()

  // The same dialog again: this one is the last
  await button.click()
  await expect(confirm).toContainText('Sync is off')
  await confirm.getByRole('button', { name: 'Cancel' }).click()
  await expect(button).toBeFocused()
})

test('removes the remote, then adds the same one again', async ({
  page,
  vault,
}) => {
  const remote = makeBare(vault, 'remote.git')
  vault.git('remote', 'add', 'origin', remote)
  vault.git('push', '--set-upstream', 'origin', 'main')
  const confirm = page.getByRole('alertdialog', { name: 'Remove the remote?' })

  await visit(page, '/settings')
  const button = page.getByRole('button', { name: 'Remove the remote' })
  await button.click()
  await confirm.getByRole('button', { name: 'Cancel' }).click()
  await expect(button).toBeFocused()
  expect(vault.git('remote')).toBe('origin')

  await button.click()
  await confirm.getByRole('button', { name: 'Remove' }).click()

  await expect(confirm).toBeHidden()
  await expect(sidebar(page)).toContainText('Local only')
  await expect(
    page.getByRole('heading', { name: 'Vault', exact: true }),
  ).toBeFocused()
  expect(vault.git('remote')).toBe('')

  await page.getByRole('button', { name: 'Add a remote' }).click()
  await addRemote(page, remote)

  await expect(dialog(page)).toBeHidden()
  await expect(sidebar(page)).toContainText('Synced')
  expect(vault.git('rev-parse', '--abbrev-ref', '@{upstream}')).toBe(
    'origin/main',
  )
})
