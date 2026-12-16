import type { Page } from '@playwright/test'

import { expect, test } from './fixtures'
import { drawer, visit } from './support/pages'

// Answers stay away until `release`, however fast the computer is
const holdSearch = async (page: Page) => {
  let release = () => {}
  const released = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/search?*', async (route) => {
    await released
    await route.continue()
  })
  return release
}

test('opens a result from the header with the keyboard', async ({ page }) => {
  await visit(page, '/')
  await page.getByRole('combobox', { name: 'Search items' }).fill('docker')
  const results = page.getByRole('listbox', { name: 'Search results' })
  await expect(results.getByRole('option')).toHaveCount(2)

  await page.keyboard.press('ArrowDown')
  await expect(results.getByRole('option').nth(1)).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await page.keyboard.press('Enter')

  await expect(drawer(page, 'Docker networking notes')).toBeVisible()
})

// In both, the old results are on screen: Enter must not open one of them
test('waits for the results after Enter in the header', async ({ page }) => {
  await visit(page, '/')
  const search = page.getByRole('combobox', { name: 'Search items' })
  await search.fill('docker')
  await expect(page.getByRole('option')).toHaveCount(2)

  const release = await holdSearch(page)
  const asked = page.waitForRequest(/\/api\/search\?q=mongodb/)
  await search.fill('mongodb')
  await page.keyboard.press('Enter')
  await asked
  await expect(page.getByRole('dialog')).toBeHidden()

  release()
  await expect(drawer(page, 'MongoDB index strategy')).toBeVisible()
})

test('waits for the results after Enter in the palette', async ({ page }) => {
  await visit(page, '/')
  await page.keyboard.press('ControlOrMeta+k')
  const palette = page.getByRole('dialog', { name: 'Command palette' })
  const search = palette.getByRole('combobox')
  await search.fill('docker')
  await expect(palette.getByRole('option')).toHaveCount(2)

  const release = await holdSearch(page)
  // No request means that Enter opened an old result and closed the palette
  const asked = page.waitForRequest(/\/api\/search\?q=mongodb/, {
    timeout: 5_000,
  })
  await search.fill('mongodb')
  await page.keyboard.press('Enter')
  await asked
  await expect(palette).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(1)

  release()
  await expect(palette).toBeHidden()
  await expect(drawer(page, 'MongoDB index strategy')).toBeVisible()
})
