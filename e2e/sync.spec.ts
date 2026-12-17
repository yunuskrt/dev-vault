import { expect, test } from './fixtures'
import { cardLink, clickSync, sidebar, visit } from './support/pages'
import type { Checkout } from './support/vault'

const DOCKER = 'notes/docker-networking-notes.md'
const MONGO = 'notes/mongodb-index-strategy.md'

const history = (computer: Checkout) => computer.git('log', '--format=%H %s')

const subjects = (computer: Checkout) =>
  computer.git('log', '--format=%s').split('\n')

test('pushes what this computer committed', async ({ page, vault, other }) => {
  vault.setBody(DOCKER, 'Written here.')
  vault.commitAll('Edit here')
  await visit(page, '/items/note')
  await expect(sidebar(page)).toContainText('1 to push')

  await clickSync(page)
  await expect(page.getByText('Pushed 1 commit')).toBeVisible()
  await expect(sidebar(page)).toContainText('Synced')

  other.git('pull')
  expect(history(other)).toBe(history(vault))
  expect(other.read(DOCKER).body).toBe('Written here.')
})

test('pulls what the other computer pushed', async ({ page, vault, other }) => {
  other.write(
    'notes/from-afar.md',
    `---
id: from-afar
title: From afar
type: note
createdAt: 2026-08-01T12:00:00Z
updatedAt: 2026-08-01T12:00:00Z
---

Hello.
`,
  )
  other.commitAll('Add there')
  other.git('push')
  await visit(page, '/items/note')
  await expect(cardLink(page, 'From afar')).toBeHidden()

  await clickSync(page)
  await expect(page.getByText('Pulled 1 change')).toBeVisible()
  // On the page without a reload
  await expect(cardLink(page, 'From afar')).toBeVisible()

  expect(history(vault)).toBe(history(other))
  expect(vault.read('notes/from-afar.md').body).toBe('Hello.')
})

test('pulls and pushes at once, then has nothing to do', async ({
  page,
  vault,
  other,
}) => {
  other.setBody(DOCKER, 'Written there.')
  other.commitAll('Edit there')
  other.git('push')
  vault.setBody(MONGO, 'Written here.')
  vault.commitAll('Edit here')
  await visit(page, '/items/note')

  await clickSync(page)
  await expect(
    page.getByText('Pulled 1 change and pushed 1 commit'),
  ).toBeVisible()

  // No merge commit
  expect(subjects(vault)).toEqual(['Edit here', 'Edit there', 'Seed the vault'])
  other.git('pull')
  expect(history(other)).toBe(history(vault))
  for (const computer of [vault, other]) {
    expect(computer.read(DOCKER).body).toBe('Written there.')
    expect(computer.read(MONGO).body).toBe('Written here.')
  }

  const before = history(vault)
  await clickSync(page)
  await expect(page.getByText('Already up to date')).toBeVisible()
  expect(history(vault)).toBe(before)
})

test('says how to add a remote when it is gone', async ({
  page,
  vault,
  other,
}) => {
  await visit(page, '/items/note')
  await expect(sidebar(page)).toContainText('Synced')
  // While the page is open: without a remote it doesn't offer Sync
  vault.git('remote', 'remove', 'origin')

  await clickSync(page)
  await expect(page.getByText('No remote configured')).toBeVisible()
  await expect(
    page.getByText('Choose Add remote in the sidebar', { exact: false }),
  ).toBeVisible()
  await expect(sidebar(page)).toContainText('Local only')
  await expect(
    page.getByRole('button', { name: /^Sync with the remote/ }),
  ).toBeHidden()
  expect(history(vault)).toBe(history(other))
})

for (const { name, login } of [
  { name: 'no login', login: null },
  { name: 'a wrong login', login: 'someone:hunter2-token' },
]) {
  test(`says that the remote refused ${name}`, async ({
    page,
    app,
    vault,
    refusingServer,
  }) => {
    const address = `${login ? `${login}@` : ''}${refusingServer.host}`
    vault.git('remote', 'add', 'origin', `http://${address}/vault.git`)
    await visit(page, '/items/note')

    await clickSync(page)
    await expect(
      page.getByText('Could not authenticate with the remote.'),
    ).toBeVisible()

    // Git did ask the server, with this login and no other
    expect(refusingServer.logins.length).toBeGreaterThan(0)
    expect(refusingServer.logins.at(-1)).toBe(login)
    const shown = `${await page.content()}${app.log()}`
    expect(shown).not.toContain('hunter2')
    expect(shown).not.toContain('someone')
  })
}
