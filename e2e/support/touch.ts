import type { Locator, Page } from '@playwright/test'

import { settled } from './pages'

const CONTROLS = [
  'a[href]',
  'button',
  'input',
  'textarea',
  'select',
  '[contenteditable="true"]',
  '[role="button"]',
  '[role="checkbox"]',
  '[role="combobox"]',
  '[role="menuitem"]',
  '[role="option"]',
  '[role="tab"]',
].join()

type Control = {
  name: string
  width: number
  height: number
  // How far it goes past the right edge of the screen
  outside: number
}

// Every control that shows, also below the fold
export const controlsOf = async (scope: Locator): Promise<Control[]> => {
  await settled(scope)

  return scope.evaluate((root, selector) => {
    // A card's link covers the whole card through ::after
    const touchedBox = (element: Element): DOMRect => {
      const { position } = getComputedStyle(element, '::after')
      const card = position === 'absolute' && element.closest('.relative')
      return (card || element).getBoundingClientRect()
    }

    return [...root.querySelectorAll(selector)]
      .filter(
        (element) =>
          element.checkVisibility({ visibilityProperty: true }) &&
          // `sr-only` is one pixel
          element.getBoundingClientRect().width > 1,
      )
      .map((element) => {
        const { width, height, right } = touchedBox(element)
        return {
          name:
            element.getAttribute('aria-label') ||
            element.textContent?.trim().slice(0, 40) ||
            element.id,
          width: Math.round(width),
          height: Math.round(height),
          outside: Math.max(0, Math.round(right - window.screen.width)),
        }
      })
  }, CONTROLS)
}

// Elements that scroll sideways, except code, which may
export const sidewaysScrollers = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll('html, body, body *')]
      .filter((element) => {
        if (element.closest('pre, .cm-editor')) return false
        const { overflowX } = getComputedStyle(element)
        const scrolls =
          element === document.documentElement ||
          overflowX === 'auto' ||
          overflowX === 'scroll'
        return scrolls && element.scrollWidth > element.clientWidth
      })
      .map((element) => `${element.tagName} ${element.className}`),
  )
