import { expect, type Locator, type Page } from '@playwright/test'

// The shortcut button exists only once React runs; a click before is lost
export const visit = async (page: Page, path: string): Promise<void> => {
  await page.goto(path)
  // Not its role, as it is hidden on a touch screen
  await expect(
    page.locator('button[aria-label^="Open the command palette"]'),
  ).toBeAttached()
}

export const main = (page: Page): Locator => page.getByRole('main')

export const cardLink = (page: Page, title: string): Locator =>
  main(page).getByRole('link', { name: title, exact: true })

export const drawer = (page: Page, title: string): Locator =>
  page.getByRole('dialog', { name: title, exact: true })

export const openCard = async (page: Page, title: string): Promise<Locator> => {
  await cardLink(page, title).click()
  const opened = drawer(page, title)
  await expect(opened).toBeVisible()
  return opened
}

// From a list page, which chooses the type: "New Note", "New Image"
export const openNewItem = async (
  page: Page,
  typeLabel: string,
): Promise<Locator> => {
  await main(page)
    .getByRole('button', { name: `New ${typeLabel}`, exact: true })
    .click()
  const dialog = page.getByRole('dialog', { name: 'New item', exact: true })
  await expect(dialog).toBeVisible()
  return dialog
}

export const sidebar = (page: Page): Locator => page.getByRole('complementary')

export const clickSync = (page: Page): Promise<void> =>
  sidebar(page)
    .getByRole('button', { name: /^Sync with the remote/ })
    .click()

// Once it no longer slides or grows, so it can be measured
export const settled = (part: Locator): Promise<void> =>
  part.evaluate(async (element) => {
    const running = element.getAnimations({ subtree: true })
    await Promise.allSettled(running.map(({ finished }) => finished))
  })

// Leaves the toast on the page: nothing is clicked
export const expectCommitClear = async (opened: Locator): Promise<void> => {
  const page = opened.page()
  const toast = page.locator('[data-sonner-toast]')
  await expect(toast).toBeVisible()
  await settled(toast)
  const over = await toast.boundingBox()
  const commit = await opened
    .getByRole('button', { name: /^Commit changes/ })
    .boundingBox()
  if (!over || !commit) throw new Error('The toast or the button is gone.')

  const isApart =
    over.y + over.height <= commit.y || commit.y + commit.height <= over.y
  expect(isApart, 'the toast is clear of Commit').toBe(true)
}
