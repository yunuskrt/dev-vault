import type { Locator } from '@playwright/test'

import { expect, test } from './fixtures'
import {
  drawer,
  expectCommitClear,
  main,
  openNewItem,
  visit,
} from './support/pages'

// On the part itself, or on something in it
const hasFocus = (part: Locator): Promise<boolean> =>
  part.evaluate((element) => element.contains(document.activeElement))

test('the skip link is first, and leads to the content', async ({ page }) => {
  await visit(page, '/items/note')
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip to content' })
  await expect(skip).toBeFocused()
  // `sr-only` until it has the focus
  expect((await skip.boundingBox())?.height).toBeGreaterThan(20)

  await page.keyboard.press('Enter')
  await expect(main(page)).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(main(page).locator(':focus')).toHaveCount(1)
})

test('Open in the Created toast leads into the drawer', async ({ page }) => {
  await visit(page, '/items/note')
  const dialog = await openNewItem(page, 'Note')
  await dialog.getByLabel('Title').fill('Redis eviction')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()

  const opened = drawer(page, 'Redis eviction')
  const toast = page.locator('[data-sonner-toast]')
  await expect(toast).toContainText('Created "Redis eviction"')
  await toast.getByRole('button', { name: 'Open' }).click()
  await expect(opened).toBeVisible()
  await expect.poll(() => hasFocus(opened)).toBe(true)

  // Once the toast is gone, as it gives the focus back to the page
  await expect(toast).toBeHidden({ timeout: 10_000 })
  await expect.poll(() => hasFocus(opened)).toBe(true)
})

test('a toast stays clear of Commit', async ({ page, vault, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  vault.setBody('notes/docker-networking-notes.md', 'Edited.')
  await visit(page, '/items/note?item=mongodb-index-strategy')
  const opened = drawer(page, 'MongoDB index strategy')

  await opened.getByRole('button', { name: 'Copy' }).first().click()
  await expect(page.getByText('Content Copied To The Clipboard')).toBeVisible()
  await expectCommitClear(opened)
})
