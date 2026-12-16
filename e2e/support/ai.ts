import type { Locator, Page } from '@playwright/test'

// In a drawer, or in Settings
export const aiSection = (parent: Locator): Locator =>
  parent.getByRole('region', { name: 'AI', exact: true })

type HeldSaves = {
  // Once the first save is on its way
  isHeld: Promise<void>
  release: () => void
}

// Server Actions wait in the browser until the test lets them go
export const holdSaves = async (page: Page): Promise<HeldSaves> => {
  const held = Promise.withResolvers<void>()
  const released = Promise.withResolvers<void>()

  await page.route('**/*', async (route) => {
    if (route.request().headers()['next-action'] === undefined) {
      await route.fallback()
      return
    }

    held.resolve()
    await released.promise
    await route.continue()
  })

  return { isHeld: held.promise, release: released.resolve }
}
