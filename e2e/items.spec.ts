import { expect, test } from './fixtures'
import {
  cardLink,
  drawer,
  main,
  openCard,
  openNewItem,
  visit,
} from './support/pages'

const NOTE = 'Docker networking notes'
const NOTE_FILE = 'notes/docker-networking-notes.md'

// The smallest valid PNG: one pixel
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
)

test('creates a note', async ({ page, vault }) => {
  await visit(page, '/items/note')
  const dialog = await openNewItem(page, 'Note')

  await dialog.getByLabel('Title').fill('Redis eviction')
  await dialog.getByLabel('Description').fill('What happens when it is full')
  await dialog
    .getByRole('textbox', { name: 'Content' })
    .fill('Use **allkeys-lru** for a cache.')
  await dialog.getByLabel('Tags', { exact: true }).fill('redis, cache')
  await dialog.getByRole('button', { name: 'Save' }).click()

  await expect(dialog).toBeHidden()
  await expect(cardLink(page, 'Redis eviction')).toBeVisible()

  const { frontmatter, body } = vault.read('notes/redis-eviction.md')
  expect(frontmatter).toMatchObject({
    title: 'Redis eviction',
    type: 'note',
    description: 'What happens when it is full',
    tags: ['redis', 'cache'],
  })
  expect(body).toBe('Use **allkeys-lru** for a cache.')
})

test('creates a snippet with the code editor', async ({ page, vault }) => {
  await visit(page, '/items/snippet')
  const dialog = await openNewItem(page, 'Snippet')
  const code =
    'const wait = (ms: number) =>\n  new Promise((r) => setTimeout(r, ms))'

  await dialog.getByLabel('Title').fill('Wait a moment')
  await dialog.getByRole('combobox', { name: 'Language' }).click()
  // Not a click: a long list can still move between press and release
  const language = page.getByRole('option', { name: 'TypeScript', exact: true })
  await language.press('Enter')
  await dialog.getByRole('textbox', { name: 'Content' }).fill(code)
  await dialog.getByRole('button', { name: 'Save' }).click()

  await expect(dialog).toBeHidden()
  await expect(cardLink(page, 'Wait a moment')).toBeVisible()

  const { frontmatter, body } = vault.read('snippets/wait-a-moment.md')
  expect(frontmatter).toMatchObject({
    title: 'Wait a moment',
    type: 'snippet',
    language: 'typescript',
  })
  expect(body).toBe(code)
})

test('reads an item in the drawer', async ({ page }) => {
  await visit(page, '/items/note')
  const opened = await openCard(page, NOTE)

  await expect(page).toHaveURL(/\?item=docker-networking-notes$/)
  await expect(
    opened.getByText('Bridge vs host vs overlay networks'),
  ).toBeVisible()
  // Markdown, not its source
  await expect(opened.getByRole('listitem').first()).toContainText('bridge —')
  await expect(opened.getByText('#networking', { exact: true })).toBeVisible()
  await expect(opened.getByText('Mar 18, 2026')).toBeVisible()
  await expect(opened.getByText(/^Jul 16, 2026/)).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(opened).toBeHidden()
  await expect(page).toHaveURL(/\/items\/note$/)
})

test('edits an item', async ({ page, vault }) => {
  await visit(page, '/items/note')
  const opened = await openCard(page, NOTE)
  const before = vault.read(NOTE_FILE)
  await opened.getByRole('button', { name: 'Edit' }).click()

  const title = opened.getByLabel('Title')
  const content = opened.getByRole('textbox', { name: 'Content' })
  await expect(title).toHaveValue(NOTE)
  await expect(content).toHaveValue(before.body)
  await expect(opened.getByLabel('Tags', { exact: true })).toHaveValue(
    'docker, networking',
  )

  await title.fill('Container networks')
  await content.fill('Start with a **bridge**.')
  await opened.getByRole('button', { name: 'Save' }).click()

  const renamed = drawer(page, 'Container networks')
  await expect(renamed.getByText('Start with a bridge.')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(cardLink(page, 'Container networks')).toBeVisible()
  await expect(cardLink(page, NOTE)).toBeHidden()

  // The file follows the title, and what wasn't edited stays
  expect(vault.has(NOTE_FILE)).toBe(false)
  const after = vault.read('notes/container-networks.md')
  expect(after.body).toBe('Start with a **bridge**.')
  expect(after.frontmatter).toMatchObject({
    title: 'Container networks',
    tags: before.frontmatter.tags,
    collections: before.frontmatter.collections,
    createdAt: before.frontmatter.createdAt,
  })
  expect(after.frontmatter.updatedAt).not.toBe(before.frontmatter.updatedAt)
})

test('deletes an item after asking', async ({ page, vault }) => {
  await visit(page, '/items/note')
  const opened = await openCard(page, NOTE)

  await opened.getByRole('button', { name: 'Delete' }).click()
  const question = page.getByRole('alertdialog', { name: `Delete "${NOTE}"?` })
  await expect(question).toContainText("in your vault's Git history")
  await question.getByRole('button', { name: 'Cancel' }).click()
  await expect(question).toBeHidden()
  expect(vault.has(NOTE_FILE)).toBe(true)

  await opened.getByRole('button', { name: 'Delete' }).click()
  await question.getByRole('button', { name: 'Delete' }).click()

  await expect(opened).toBeHidden()
  await expect(cardLink(page, NOTE)).toBeHidden()
  await expect(cardLink(page, 'MongoDB index strategy')).toBeVisible()
  expect(vault.has(NOTE_FILE)).toBe(false)
})

test('marks an item from its card and from the drawer', async ({
  page,
  vault,
}) => {
  await visit(page, '/items/note')
  const flag = (name: string) => vault.read(NOTE_FILE).frontmatter[name]
  const favorite = main(page).getByRole('button', { name: `Favorite ${NOTE}` })
  const pin = main(page).getByRole('button', { name: `Pin ${NOTE}` })

  await favorite.click()
  await expect(favorite).toHaveAttribute('aria-pressed', 'true')
  // The star shows at once, before the file is written
  await expect.poll(() => flag('favorite')).toBe(true)

  const opened = await openCard(page, NOTE)
  const drawerFavorite = opened.getByRole('button', { name: 'Favorite' })
  await expect(drawerFavorite).toHaveAttribute('aria-pressed', 'true')
  await drawerFavorite.click()
  await expect.poll(() => flag('favorite')).toBeUndefined()
  await opened.getByRole('button', { name: 'Pin' }).click()
  await expect.poll(() => flag('pinned')).toBe(true)

  await page.keyboard.press('Escape')
  await expect(pin).toHaveAttribute('aria-pressed', 'true')
  await expect(favorite).toHaveAttribute('aria-pressed', 'false')
  await pin.click()
  await expect.poll(() => flag('pinned')).toBeUndefined()
})

test('uploads an image', async ({ page, vault }) => {
  await visit(page, '/items/image')
  const dialog = await openNewItem(page, 'Image')

  const chooser = page.waitForEvent('filechooser')
  await dialog.getByRole('button', { name: 'Choose file' }).click()
  await (
    await chooser
  ).setFiles({ name: 'pixel.png', mimeType: 'image/png', buffer: PIXEL })
  await expect(dialog.getByLabel('Title')).toHaveValue('pixel.png')
  await dialog.getByRole('button', { name: 'Save' }).click()

  await expect(dialog).toBeHidden()
  await expect(cardLink(page, 'pixel.png')).toBeVisible()
  const image = main(page).locator('img[src*="pixel.png"]')
  await expect(image).toHaveJSProperty('naturalWidth', 1)

  expect(vault.bytes('images/pixel.png').equals(PIXEL)).toBe(true)
  expect(vault.read('images/pixel.png.md').frontmatter).toMatchObject({
    title: 'pixel.png',
    type: 'image',
    fileName: 'pixel.png',
  })
})

test('asks before unsaved text is lost', async ({ page, vault }) => {
  await visit(page, '/items/note')
  const dialog = await openNewItem(page, 'Note')
  const title = dialog.getByLabel('Title')
  const question = page.getByRole('alertdialog', { name: 'Discard this item?' })
  await title.fill('Half an idea')

  await page.keyboard.press('Escape')
  await question.getByRole('button', { name: 'Keep editing' }).click()
  await expect(question).toBeHidden()
  await expect(title).toHaveValue('Half an idea')

  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await question.getByRole('button', { name: 'Discard' }).click()
  await expect(dialog).toBeHidden()
  expect(vault.git('status', '--short')).toBe('')
})
