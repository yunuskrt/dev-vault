import { cookies } from 'next/headers'

import type { ItemListOptions } from '@/lib/dashboard-data'
import {
  PAGE_SIZE_COOKIE,
  parseItemSort,
  parsePage,
  parsePageSize,
} from '@/lib/item-list-params'
import type { ItemSearchParams } from '@/types/dashboard'

// The sort and the page are in the address, the page size in a cookie
export const readItemListOptions = async ({
  sort,
  page,
}: ItemSearchParams): Promise<ItemListOptions> => ({
  sort: parseItemSort(sort),
  page: parsePage(page),
  size: parsePageSize((await cookies()).get(PAGE_SIZE_COOKIE)?.value),
})
