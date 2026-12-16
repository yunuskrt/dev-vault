import type { Page } from '@playwright/test'

import { expect, test } from './fixtures'
import { cardLink, openCard, openNewItem, visit } from './support/pages'

const NOTE = 'Docker networking notes'
const NOTE_FILE = 'notes/docker-networking-notes.md'

const NEW_FILE = `---
id: from-the-editor
title: From the editor
type: note
createdAt: 2026-08-01T12:00:00Z
updatedAt: 2026-08-01T12:00:00Z
---

Hello.
`

// Every page here has the focus, so a real return never reaches it
const comeBack = (page: Page): Promise<void> =>
  page.evaluate(() => {
    window.dispatchEvent(new Event('focus'))
  })

test('shows what changed on disk', async ({ page, vault }) => {
  await visit(page, '/items/note')
  vault.write('notes/from-the-editor.md', NEW_FILE)
  await expect(cardLink(page, 'From the editor')).toBeHidden()

  await comeBack(page)
  await expect(cardLink(page, 'From the editor')).toBeVisible()
  await expect(page.getByRole('complementary')).toContainText('1 uncommitted')
})

test('keeps the place in the page and the drawer', async ({ page, vault }) => {
  await page.setViewportSize({ width: 1280, height: 500 })
  await visit(page, '/')
  // Not by its role, which the open drawer hides
  const content = page.locator('main')
  const scrollTop = () => content.evaluate((element) => element.scrollTop)
  await cardLink(page, NOTE).first().scrollIntoViewIfNeeded()
  const before = await scrollTop()
  expect(before).toBeGreaterThan(100)

  const opened = await openCard(page, NOTE)
  vault.setBody(NOTE_FILE, 'Written in another program.')
  await comeBack(page)
  await expect(opened.getByText('Written in another program.')).toBeVisible()
  expect(await scrollTop()).toBe(before)

  await page.keyboard.press('Escape')
  await expect(opened).toBeHidden()
  expect(await scrollTop()).toBe(before)
})

test('never refreshes over unsaved text', async ({ page, vault }) => {
  await visit(page, '/items/note')
  const dialog = await openNewItem(page, 'Note')
  await dialog.getByLabel('Title').fill('Half a thought')
  vault.write('notes/from-the-editor.md', NEW_FILE)

  // Asked before each refresh: is the server there?
  const pings: string[] = []
  page.on('request', (request) => {
    if (request.url().endsWith('/api/ping')) pings.push(request.url())
  })
  await comeBack(page)
  // Nothing to wait for: the proof is that nothing happens
  await page.waitForTimeout(1_000)
  expect(pings).toEqual([])
  await expect(page.getByText('From the editor')).toHaveCount(0)
  await expect(dialog.getByLabel('Title')).toHaveValue('Half a thought')

  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Discard' }).click()
  await expect(dialog).toBeHidden()
  await comeBack(page)
  await expect(cardLink(page, 'From the editor')).toBeVisible()
  expect(pings).toHaveLength(1)
})
