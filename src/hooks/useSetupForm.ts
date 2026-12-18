'use client'

import { useEffect, useRef, useState } from 'react'
import { checkSetupFolder } from '@/actions/setup'
import { callAction } from '@/lib/call-action'
import type { ActionResult } from '@/types/actions'
import type { FolderCheck, FolderUse } from '@/types/setup'

export const DEFAULT_FOLDER = '~/devvault'

export type SetupField = 'folder' | 'address'

type Errors = Partial<Record<SetupField | 'form', string>>

export type SetupForm = {
  folder: string
  errors: Errors
  // What it is doing, such as "Cloning…"; null when idle
  working: string | null
  isChecking: boolean
  // The last check of the folder as it is typed now
  check: FolderCheck | null
  setFolder: (folder: string) => void
  clearError: (field: SetupField) => void
  showError: (field: SetupField, message: string) => void
  // Quiet on leaving the field, or Tab would be pulled back to it
  checkFolder: (options?: { isQuiet?: boolean }) => Promise<FolderCheck | null>
  // `onDone` only on success: some actions answer null either way
  run: <T>(
    label: string,
    call: () => Promise<ActionResult<T>>,
    onDone?: (data: T) => void,
  ) => Promise<T | null>
}

// The ids of a form's fields, so a refusal can move the focus there
export const fieldId = (idPrefix: string, field: SetupField): string =>
  `${idPrefix}-${field}`

export const useSetupForm = (
  use: FolderUse,
  idPrefix: string,
  onWorkingChange: (isWorking: boolean) => void,
): SetupForm => {
  const [folder, setFolderValue] = useState(DEFAULT_FOLDER)
  const [errors, setErrors] = useState<Errors>({})
  const [working, setWorking] = useState<string | null>(null)
  const [isChecking, setIsChecking] = useState(false)
  const [check, setCheck] = useState<FolderCheck | null>(null)
  // Focused once the reason shows, as it describes the field
  const focusField = useRef<SetupField | null>(null)
  // A check that comes back after the folder changed is stale
  const latestFolder = useRef(folder)

  useEffect(() => {
    if (focusField.current === null) return
    document.getElementById(fieldId(idPrefix, focusField.current))?.focus()
    focusField.current = null
  }, [errors, idPrefix])

  const fail = (result: { error: string; code?: string }, isQuiet = false) => {
    const field: SetupField | 'form' =
      result.code === 'FOLDER_REFUSED'
        ? 'folder'
        : result.code === 'ADDRESS_REFUSED'
          ? 'address'
          : 'form'
    if (field !== 'form' && !isQuiet) focusField.current = field
    setErrors({ [field]: result.error })
  }

  const setFolder = (next: string) => {
    latestFolder.current = next
    setFolderValue(next)
    setCheck(null)
    setErrors(({ folder: _folder, form: _form, ...rest }) => rest)
  }

  const showError = (field: SetupField, message: string) => {
    focusField.current = field
    setErrors({ [field]: message })
  }

  const clearError = (field: SetupField) =>
    setErrors(({ [field]: _cleared, form: _form, ...rest }) => rest)

  const checkFolder = async ({
    isQuiet = false,
  } = {}): Promise<FolderCheck | null> => {
    const checked = folder
    setIsChecking(true)
    const result = await callAction(() =>
      checkSetupFolder({ folder: checked, use }),
    )
    setIsChecking(false)

    if (latestFolder.current !== checked) return null
    if (!result.success) {
      fail(result, isQuiet)
      return null
    }

    setCheck(result.data)
    return result.data
  }

  const run = async <T>(
    label: string,
    call: () => Promise<ActionResult<T>>,
    onDone?: (data: T) => void,
  ): Promise<T | null> => {
    setWorking(label)
    onWorkingChange(true)
    setErrors({})
    const result = await callAction(call)
    setWorking(null)
    onWorkingChange(false)

    if (result.success) {
      onDone?.(result.data)
      return result.data
    }
    fail(result)
    return null
  }

  return {
    folder,
    errors,
    working,
    isChecking,
    check,
    setFolder,
    clearError,
    showError,
    checkFolder,
    run,
  }
}
