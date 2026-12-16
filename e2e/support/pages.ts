import { expect, type Locator, type Page } from '@playwright/test'

// The shortcut button exists only once React runs; a click before is lost
export const visit = async (page: Page, path: string): Promise<void> => {
  await page.goto(path)
  await expect(
    page.getByRole('button', { name: /^Open the command palette/ }),
  ).toBeVisible()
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
