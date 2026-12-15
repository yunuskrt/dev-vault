import 'server-only'

import { loadVault } from '@/lib/vault'
import type { Item } from '@/types/vault'

export type VaultTag = { tag: string; count: number }

type Tally = { count: number; spellings: Map<string, number> }

const mostUsed = (spellings: Map<string, number>): string =>
  [...spellings].reduce((best, entry) => (entry[1] > best[1] ? entry : best))[0]

// One entry per tag, case ignored, counted once per item
export const countTags = (items: readonly Item[]): VaultTag[] => {
  const tallies = new Map<string, Tally>()

  for (const item of items) {
    const seen = new Set<string>()
    for (const tag of item.tags) {
      const key = tag.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)

      const tally = tallies.get(key) ?? { count: 0, spellings: new Map() }
      tally.count += 1
      tally.spellings.set(tag, (tally.spellings.get(tag) ?? 0) + 1)
      tallies.set(key, tally)
    }
  }

  return [...tallies.values()]
    .map(({ count, spellings }) => ({ tag: mostUsed(spellings), count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
}

export const listVaultTags = async (): Promise<VaultTag[]> =>
  countTags((await loadVault()).items)
