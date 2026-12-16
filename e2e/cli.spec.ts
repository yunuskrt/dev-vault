import { execFileSync } from 'node:child_process'
import path from 'node:path'

import { expect, test } from './fixtures'
import { PROJECT_ROOT } from './support/environment'
import { cardLink, openNewItem, visit } from './support/pages'

// Empty, not left out: .env.local would then name the real vault
test.use({
  appEnv: async ({ vault }, provide) =>
    provide({ ...vault.env, DEVVAULT_PATH: '' }),
})

test('sets up a vault, which the app then opens', async ({
  page,
  vault,
  appEnv,
}) => {
  const folder = path.join(path.dirname(vault.root), 'made-by-init')
  const run = (cwd: string, program: string, ...args: string[]): string =>
    execFileSync(program, args, { cwd, env: appEnv, encoding: 'utf8' })

  await page.goto('/')
  await expect(
    page.getByRole('heading', { name: 'No vault configured' }),
  ).toBeVisible()
  await expect(page.getByText('npm run devvault -- init')).toBeVisible()

  const printed = run(
    PROJECT_ROOT,
    process.execPath,
    '--import',
    'tsx',
    '--conditions=react-server',
    'src/cli/index.ts',
    'init',
    folder,
  )
  expect(printed).toContain(`✓ Created a vault in ${folder}`)

  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(
    page.getByRole('heading', { name: 'Dashboard', level: 1 }),
  ).toBeVisible()

  await visit(page, '/items/note')
  const dialog = await openNewItem(page, 'Note')
  await dialog.getByLabel('Title').fill('First note')
  await dialog.getByRole('textbox', { name: 'Content' }).fill('Hello')
  await dialog.getByRole('button', { name: 'Save' }).click()

  await expect(cardLink(page, 'First note')).toBeVisible()
  expect(run(folder, 'git', 'status', '--short')).toBe(
    'A  notes/first-note.md\n',
  )
})
