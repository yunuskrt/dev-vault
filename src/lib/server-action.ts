import 'server-only'

import { revalidatePath } from 'next/cache'
import type { z } from 'zod'

import { VaultError } from '@/lib/errors'
import { GitError, describeForLog } from '@/lib/git/errors'
import { firstIssue } from '@/lib/item-input'
import type { ActionErrorCode, ActionResult } from '@/types/actions'

// Input is checked here, and no path or Git text reaches the browser

type Failure = { success: false; error: string; code?: ActionErrorCode }

type CodeOf = (error: unknown) => ActionErrorCode | undefined

const itemChanged: CodeOf = (error) =>
  error instanceof VaultError && error.code === 'ITEM_CHANGED'
    ? 'ITEM_CHANGED'
    : undefined

// Only our own errors are safe to show. The rest may hold a path
export const toFailure = (
  error: unknown,
  context: string,
  codeOf: CodeOf = itemChanged,
): Failure => {
  if (error instanceof VaultError || error instanceof GitError) {
    const code = codeOf(error)
    return code
      ? { success: false, error: error.message, code }
      : { success: false, error: error.message }
  }

  console.error(`[devvault] ${context} failed: ${describeForLog(error)}`)
  return {
    success: false,
    error:
      'Something went wrong saving to your vault. Check the server log for details.',
  }
}

// Layout scope, or the sidebar keeps its old count of changes
export const revalidateVault = (): void => {
  revalidatePath('/', 'layout')
}

export const readAction = async <Input, Output>(
  context: string,
  schema: z.ZodType<Input>,
  input: unknown,
  run: (parsed: Input) => Promise<Output>,
  codeOf?: CodeOf,
): Promise<ActionResult<Output>> => {
  const parsed = schema.safeParse(input)

  if (!parsed.success) {
    const error = firstIssue(parsed.error)
    const code = codeOf?.(parsed.error)
    return code ? { success: false, error, code } : { success: false, error }
  }

  try {
    return { success: true, data: await run(parsed.data) }
  } catch (error) {
    return toFailure(error, context, codeOf)
  }
}

export const action = async <Input, Output>(
  context: string,
  schema: z.ZodType<Input>,
  input: unknown,
  run: (parsed: Input) => Promise<Output>,
  codeOf?: CodeOf,
): Promise<ActionResult<Output>> => {
  const result = await readAction(context, schema, input, run, codeOf)
  if (result.success) revalidateVault()

  return result
}
