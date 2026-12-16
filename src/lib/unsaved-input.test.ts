import { describe, expect, it } from 'vitest'

import { hasUnsavedInput, markUnsaved } from '@/lib/unsaved-input'

describe('unsaved input', () => {
  it('counts each form until it lets go', () => {
    expect(hasUnsavedInput()).toBe(false)

    const releaseEdit = markUnsaved()
    const releaseNew = markUnsaved()
    expect(hasUnsavedInput()).toBe(true)

    releaseEdit()
    expect(hasUnsavedInput()).toBe(true)

    releaseNew()
    expect(hasUnsavedInput()).toBe(false)
  })

  it('counts a form once when it lets go twice', () => {
    const releaseEdit = markUnsaved()
    const releaseNew = markUnsaved()

    releaseEdit()
    releaseEdit()
    expect(hasUnsavedInput()).toBe(true)

    releaseNew()
    expect(hasUnsavedInput()).toBe(false)
  })
})
