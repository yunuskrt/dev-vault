import fs from 'node:fs'
import os from 'node:os'

import { expect, test } from './fixtures'
import { testEnvironment } from './support/environment'
import { cardLink, main, openCard, openNewItem, visit } from './support/pages'

test('puts an item in a new collection', async ({ page, vault }) => {
  await visit(page, '/collections')
  await page
    .getByRole('button', { name: 'New Collection', exact: true })
    .first()
    .click()
  const create = page.getByRole('dialog', { name: 'New collection' })
  await create.getByLabel('Name').fill('Deploy notes')
  await create.getByLabel('Description').fill('How we ship')
  await create.getByRole('button', { name: 'Create' }).click()

  await expect(page).toHaveURL(/\/collections\/deploy-notes$/)
  await expect(
    main(page).getByRole('heading', { name: 'Deploy notes', level: 1 }),
  ).toBeVisible()
  const { frontmatter, body } = vault.read('collections/deploy-notes.md')
  expect(frontmatter).toEqual({ id: 'deploy-notes', name: 'Deploy notes' })
  expect(body).toBe('How we ship')

  await visit(page, '/items/note')
  const item = await openCard(page, 'MongoDB index strategy')
  await item.getByRole('button', { name: 'Edit' }).click()
  await item.getByRole('button', { name: /^Collections/ }).click()
  await page.getByRole('checkbox', { name: 'Deploy notes' }).check()
  await page.keyboard.press('Escape')
  await item.getByRole('button', { name: 'Save' }).click()
  await item.getByRole('link', { name: 'Deploy notes' }).click()

  await expect(page).toHaveURL(/\/collections\/deploy-notes$/)
  await expect(cardLink(page, 'MongoDB index strategy')).toBeVisible()
  expect(
    vault.read('notes/mongodb-index-strategy.md').frontmatter.collections,
  ).toEqual(['deploy-notes'])
})

test('commits what changed', async ({ page, vault }) => {
  await visit(page, '/items/command')
  const sidebar = page.getByRole('complementary')
  const commit = sidebar.getByRole('button', { name: /^Commit changes/ })
  await expect(sidebar).toContainText('Local only')
  await expect(commit).toBeHidden()

  const dialog = await openNewItem(page, 'Command')
  await dialog.getByLabel('Title').fill('List open ports')
  await dialog.getByRole('textbox', { name: 'Content' }).fill('lsof -i')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(commit).toHaveText('1 uncommitted')
  await commit.click()

  await expect(page.getByText('Committed 1 file')).toBeVisible()
  await expect(commit).toBeHidden()
  await expect(sidebar).toContainText('Local only')
  expect(vault.git('status', '--short')).toBe('')
  expect(vault.git('log', '--format=%s')).toBe(
    'Update vault: 1 file\nSeed the vault',
  )
  expect(vault.git('show', '--name-only', '--format=')).toBe(
    'commands/list-open-ports.md',
  )
})

test('comes back when a missing vault is there again', async ({
  page,
  vault,
}) => {
  const away = `${vault.root}-away`
  fs.renameSync(vault.root, away)
  await page.goto('/')
  await expect(
    page.getByRole('heading', { name: "Can't open your vault" }),
  ).toBeVisible()

  // Nothing is created in its place
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  expect(fs.existsSync(vault.root)).toBe(false)

  fs.renameSync(away, vault.root)
  await expect(async () => {
    // Gone once the page is back, and a click would wait for it forever
    const again = page.getByRole('button', { name: 'Try again' })
    if (await again.isVisible()) await again.click({ timeout: 2_000 })
    await expect(
      page.getByRole('heading', { name: 'Dashboard', level: 1 }),
    ).toBeVisible({ timeout: 2_000 })
  }).toPass()
})

// The key in .env.local must never reach a test: support/environment.ts
test('runs without the OpenAI key of this computer', async ({ page }) => {
  await visit(page, '/settings')

  const ai = page.getByRole('region', { name: 'AI' })
  await expect(ai.getByText('Not set', { exact: true })).toBeVisible()
  await expect(ai.getByRole('button', { name: 'Test connection' })).toBeHidden()
})

test('refuses a vault that is not in the temp folder', () => {
  for (const folder of [os.homedir(), os.tmpdir(), process.cwd()]) {
    expect(() => testEnvironment(folder, 'unused')).toThrow(/temp folder/)
  }
})
