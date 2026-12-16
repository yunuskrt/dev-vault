import fs from 'node:fs'
import path from 'node:path'

import type { Locator, Page } from '@playwright/test'

import { expect, test } from './fixtures'
import { clickSync, sidebar, visit } from './support/pages'
import type { Checkout } from './support/vault'

const DOCKER = 'notes/docker-networking-notes.md'
const MONGO = 'notes/mongodb-index-strategy.md'
const SCRIPT = 'files/deploy.sh'

const history = (computer: Checkout) => computer.git('log', '--format=%H %s')

const pushFromOther = (other: Checkout, files: string[]) => {
  for (const file of files) other.setBody(file, 'Written there.')
  other.commitAll('Edit there')
  other.git('push')
}

const paused = (page: Page): Locator =>
  sidebar(page).getByRole('button', { name: /^Rebase paused/ })

const conflictDialog = (page: Page): Locator =>
  page.getByRole('dialog', { name: 'Resolve conflicts' })

const openConflicts = async (page: Page): Promise<Locator> => {
  await paused(page).click()
  const dialog = conflictDialog(page)
  await expect(dialog).toBeVisible()
  return dialog
}

const row = (dialog: Locator, file: string): Locator =>
  dialog.getByRole('listitem').filter({ hasText: file })

const keep = (dialog: Locator, file: string, side: 'mine' | 'theirs') =>
  row(dialog, file)
    .getByRole('button', {
      name: side === 'mine' ? /^Keep this computer’s/ : /^Keep the incoming/,
    })
    .click()

const complete = (dialog: Locator): Locator =>
  dialog.getByRole('button', { name: 'Complete merge' })

// The last Sync, after which both computers are the same
const syncToOther = async (page: Page, vault: Checkout, other: Checkout) => {
  await clickSync(page)
  await expect(page.getByText('Pushed 1 commit')).toBeVisible()
  await expect(sidebar(page)).toContainText('Synced')
  other.git('pull')
  expect(history(other)).toBe(history(vault))
}

// Tab, as a person would, and not `focus()`
const tabTo = async (page: Page, target: Locator) => {
  await expect(target).toBeVisible()
  for (let presses = 0; presses < 60; presses += 1) {
    if (await target.evaluate((node) => node === document.activeElement)) return
    await page.keyboard.press('Tab')
  }
  await expect(target).toBeFocused()
}

test('keeps mine in one file and theirs in another', async ({
  page,
  vault,
  other,
}) => {
  pushFromOther(other, [DOCKER, MONGO])
  vault.setBody(DOCKER, 'Written here.')
  vault.setBody(MONGO, 'Written here.')
  vault.commitAll('Edit here')
  await visit(page, '/items/note')
  await clickSync(page)

  const dialog = await openConflicts(page)
  await expect(dialog.getByRole('listitem')).toHaveCount(2)
  await expect(complete(dialog)).toBeDisabled()
  await keep(dialog, DOCKER, 'mine')
  await expect(dialog.getByRole('listitem')).toHaveCount(1)
  await keep(dialog, MONGO, 'theirs')
  await expect(dialog.getByRole('listitem')).toHaveCount(0)
  await complete(dialog).click()

  await expect(page.getByText('Merge completed')).toBeVisible()
  await expect(dialog).toBeHidden()
  await syncToOther(page, vault, other)
  for (const computer of [vault, other]) {
    expect(computer.read(DOCKER).body).toBe('Written here.')
    expect(computer.read(MONGO).body).toBe('Written there.')
  }
})

test('goes on to the next commit that conflicts', async ({
  page,
  vault,
  other,
}) => {
  pushFromOther(other, [DOCKER, MONGO])
  vault.setBody(DOCKER, 'Written here.')
  vault.commitAll('Edit the first note')
  vault.setBody(MONGO, 'Written here.')
  vault.commitAll('Edit the second note')
  await visit(page, '/items/note')
  await clickSync(page)

  const dialog = await openConflicts(page)
  await expect(dialog.getByRole('listitem')).toHaveCount(1)
  await keep(dialog, DOCKER, 'mine')
  await complete(dialog).click()

  // No reload: the dialog stays and has the next file
  await expect(page.getByText('More files are in conflict')).toBeVisible()
  await expect(dialog.getByRole('listitem')).toHaveCount(1)
  await expect(row(dialog, MONGO)).toBeVisible()
  await expect(complete(dialog)).toBeDisabled()
  await expect(page.getByText('Merge completed')).toBeHidden()

  // The second commit changes nothing now, so Git drops it
  await keep(dialog, MONGO, 'theirs')
  await complete(dialog).click()
  await expect(page.getByText('Merge completed')).toBeVisible()
  await expect(dialog).toBeHidden()
  await syncToOther(page, vault, other)
  expect(vault.read(DOCKER).body).toBe('Written here.')
  expect(vault.read(MONGO).body).toBe('Written there.')
})

test('puts everything back after Abort', async ({ page, vault, other }) => {
  pushFromOther(other, [DOCKER])
  vault.setBody(DOCKER, 'Written here.')
  vault.commitAll('Edit here')
  // Not committed, and not in conflict
  vault.setBody(MONGO, 'Half an idea.')
  const before = history(vault)
  const statusBefore = vault.git('status', '--short')
  await visit(page, '/items/note')
  await clickSync(page)

  const dialog = await openConflicts(page)
  await dialog.getByRole('button', { name: 'Abort' }).click()
  await expect(page.getByText(/^Rebase aborted/)).toBeVisible()
  await expect(dialog).toBeHidden()
  await expect(paused(page)).toBeHidden()

  expect(history(vault)).toBe(before)
  expect(vault.git('branch', '--show-current')).toBe('main')
  expect(vault.git('status', '--short')).toBe(statusBefore)
  expect(vault.read(DOCKER).body).toBe('Written here.')
  expect(vault.read(MONGO).body).toBe('Half an idea.')
})

test('never loses an edit that was not committed', async ({
  page,
  vault,
  other,
}) => {
  pushFromOther(other, [DOCKER])
  vault.setBody(DOCKER, 'Half an idea.')
  await visit(page, '/items/note')
  await clickSync(page)

  await sidebar(page)
    .getByRole('button', { name: '1 conflict', exact: true })
    .click()
  const dialog = conflictDialog(page)
  await expect(row(dialog, DOCKER)).toBeVisible()
  // Nothing is paused: an abort could only undo the user's own edit
  await expect(dialog.getByRole('button', { name: 'Abort' })).toBeHidden()

  await keep(dialog, DOCKER, 'mine')
  await complete(dialog).click()
  await expect(page.getByText(/^Conflicts resolved/)).toBeVisible()
  await expect(dialog).toBeHidden()
  expect(vault.read(DOCKER).body).toBe('Half an idea.')

  await sidebar(page)
    .getByRole('button', { name: /^Commit changes/ })
    .click()
  await expect(page.getByText('Committed 1 file')).toBeVisible()
  await syncToOther(page, vault, other)
  expect(other.read(DOCKER).body).toBe('Half an idea.')
})

test('resolves a conflict with the keyboard only', async ({
  page,
  vault,
  other,
}) => {
  // A script: Open refuses it, so nothing starts on this computer
  fs.mkdirSync(path.join(vault.root, 'files'), { recursive: true })
  vault.write(SCRIPT, 'echo base\n')
  vault.commitAll('Add a script')
  vault.git('push')
  other.git('pull')
  other.write(SCRIPT, 'echo there\n')
  other.commitAll('Edit there')
  other.git('push')
  vault.write(SCRIPT, 'echo here\n')
  vault.commitAll('Edit here')
  await visit(page, '/items/note')

  await tabTo(
    page,
    sidebar(page).getByRole('button', { name: /^Sync with the remote/ }),
  )
  await page.keyboard.press('Enter')
  await tabTo(page, paused(page))
  await page.keyboard.press('Enter')
  const dialog = conflictDialog(page)
  const open = dialog.getByRole('button', { name: `Open ${SCRIPT}` })
  await tabTo(page, open)
  await page.keyboard.press('Enter')
  await expect(page.getByText(/could run it/)).toBeVisible()
  await expect(open).toBeFocused()

  // From Open, so the place in the list was kept
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Shift+Tab')
  await expect(
    dialog.getByRole('button', { name: /^Keep this computer’s/ }),
  ).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(dialog.getByText('No files are in conflict.')).toBeVisible()
  await tabTo(page, complete(dialog))
  await page.keyboard.press('Enter')

  await expect(page.getByText('Merge completed')).toBeVisible()
  await expect(dialog).toBeHidden()
  await syncToOther(page, vault, other)
  expect(other.bytes(SCRIPT).toString()).toBe('echo here\n')
})

test('keeps the focus on Open in the list of unreadable files', async ({
  page,
  vault,
}) => {
  vault.write('notes/broken.md', 'No frontmatter.\n')
  await visit(page, '/items/note')
  await sidebar(page)
    .getByRole('button', { name: '1 file needs attention' })
    .click()
  const dialog = page.getByRole('dialog', { name: 'Files that need attention' })
  const open = dialog.getByRole('button', { name: 'Open notes/broken.md' })
  await expect(open).toBeVisible()
  // Gone before the click, so Open refuses it and starts nothing
  fs.rmSync(path.join(vault.root, 'notes/broken.md'))

  await open.press('Enter')
  await expect(page.getByText(/no longer in your vault/)).toBeVisible()
  await expect(open).toBeFocused()
})
