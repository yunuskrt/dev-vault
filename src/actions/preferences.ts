'use server'

import { cookies } from 'next/headers'
import { z } from 'zod'

import type { ActionResult } from '@/types/actions'
import {
  PAGE_SIZE_COOKIE,
  PAGE_SIZES,
  type PageSize,
} from '@/lib/item-list-params'

const ONE_YEAR_IN_SECONDS = 60 * 60 * 24 * 365

const pageSizeSchema = z.literal(PAGE_SIZES)

// Setting a cookie renders the page again, so nothing is revalidated
export const setPageSize = async (
  size: unknown,
): Promise<ActionResult<PageSize>> => {
  const parsed = pageSizeSchema.safeParse(size)
  if (!parsed.success) {
    return { success: false, error: 'That page size is not in the list.' }
  }

  const store = await cookies()
  store.set(PAGE_SIZE_COOKIE, String(parsed.data), {
    maxAge: ONE_YEAR_IN_SECONDS,
    httpOnly: true,
    sameSite: 'lax',
  })

  return { success: true, data: parsed.data }
}
