import 'server-only'

import { cache } from 'react'

import { describeForLog } from '@/lib/git/errors'
import { loadGitStatus } from '@/lib/git'
import { createGitService } from '@/lib/git/simple-git-service'
import { parseFrontmatter } from '@/lib/markdown/frontmatter'
import { resolveVaultPath } from '@/lib/vault/config'
import { loadVault } from '@/lib/vault/index'
import { typeForPath } from '@/lib/vault/layout'
import { itemFrontmatterSchema } from '@/lib/vault/schema'
import type { ConflictEntry, VaultAlerts } from '@/types/dashboard'

// A conflicted file often can't be read, so the title may stay null
const describeConflict = async (
  path: string,
  titleFromVault: string | undefined,
  readSide: (path: string) => Promise<string>,
): Promise<ConflictEntry> => {
  const type = typeForPath(path) ?? null

  if (titleFromVault) return { path, title: titleFromVault, type }

  try {
    const { data } = parseFrontmatter(await readSide(path))
    const parsed = itemFrontmatterSchema.safeParse(data)

    return {
      path,
      title: parsed.success ? parsed.data.title : null,
      type: parsed.success ? parsed.data.type : type,
    }
  } catch {
    // Must not throw: the path alone is enough to resolve it
    return { path, title: null, type }
  }
}

export const loadVaultAlerts = cache(async (): Promise<VaultAlerts> => {
  const [git, vault] = await Promise.all([loadGitStatus(), loadVault()])

  const issues = vault.errors.map((error) => ({
    path: error.path,
    message: error.message,
  }))

  // Not an error: the sidebar already shows why Git isn't available
  if (!git.ok) return { conflicts: [], operation: null, issues }

  const { conflicted } = git.status

  // A rebase stays paused after the last conflict, and Abort needs this
  if (conflicted.length === 0) {
    return { conflicts: [], operation: git.operation, issues }
  }

  const titleByPath = new Map(
    [...vault.itemPaths].flatMap(([id, path]) => {
      const item = vault.items.find((entry) => entry.id === id)
      return item ? [[path, item.title] as const] : []
    }),
  )

  const service = createGitService(await resolveVaultPath())

  const readMine = async (path: string): Promise<string> =>
    (await service.readConflictSides(path)).mine

  const conflicts = await Promise.all(
    conflicted.map((path) =>
      describeConflict(path, titleByPath.get(path), readMine),
    ),
  ).catch((error: unknown) => {
    // Without titles the list still works, so this is only logged
    console.error(
      `[devvault] could not read conflict sides: ${describeForLog(error)}`,
    )
    return conflicted.map((path) => ({
      path,
      title: null,
      type: typeForPath(path) ?? null,
    }))
  })

  return { conflicts, operation: git.operation, issues }
})
