'use client'

import { useEffect, useRef, useState } from 'react'

import { AI_ERROR_CODES } from '@/types/ai'
import type { AiFailure, AiRequestState, AiResult } from '@/types/ai'

const AI_REQUEST_FAILED: AiFailure = {
  code: 'UNKNOWN',
  message: "The request didn't reach DevVault. Try again.",
}

const isErrorCode = (code: unknown): boolean =>
  (AI_ERROR_CODES as readonly unknown[]).includes(code)

// Anything else, such as an HTML error page, counts as a failed request
const readResult = <T>(body: unknown): AiResult<T> | null => {
  if (typeof body !== 'object' || body === null) return null
  const result = body as { success?: unknown; error?: { code?: unknown } }

  if (result.success === true) return body as AiResult<T>
  if (result.success === false && isErrorCode(result.error?.code)) {
    return body as AiResult<T>
  }
  return null
}

const postJson = async <T>(
  url: string,
  body: unknown,
  signal: AbortSignal,
): Promise<AiRequestState<T>> => {
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body ?? {}),
      signal,
    })
    const result = readResult<T>(await response.json())

    if (result === null) return { status: 'failed', error: AI_REQUEST_FAILED }
    return result.success
      ? { status: 'done', data: result.data }
      : { status: 'failed', error: result.error }
  } catch {
    return { status: 'failed', error: AI_REQUEST_FAILED }
  }
}

// One request at a time; Cancel or leaving the page stops it
export const useAiRequest = <T>(url: string) => {
  const [state, setState] = useState<AiRequestState<T>>({ status: 'idle' })
  const controller = useRef<AbortController | null>(null)

  const stop = () => {
    controller.current?.abort()
    controller.current = null
  }

  useEffect(() => stop, [])

  const run = async (body?: unknown) => {
    stop()
    const current = new AbortController()
    controller.current = current
    setState({ status: 'running' })

    const next = await postJson<T>(url, body, current.signal)
    // A cancelled request's answer is dropped, even if it came
    if (current.signal.aborted) return

    controller.current = null
    setState(next)
  }

  const cancel = () => {
    stop()
    setState({ status: 'idle' })
  }

  return { state, run, cancel }
}
