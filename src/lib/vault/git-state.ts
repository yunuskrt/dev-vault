import 'server-only'

import { VaultError } from '@/lib/errors'
import { GitError } from '@/lib/git/errors'
import { createGitService } from '@/lib/git/simple-git-service'
import type { GitService } from '@/lib/git/types'
import { parseFrontmatter } from '@/lib/markdown/frontmatter'
import { resolveVaultPath } from '@/lib/vault/config'
import { assetPathFor } from '@/lib/vault/layout'
import { readVault } from '@/lib/vault/reader'
import { itemFrontmatterSchema } from '@/lib/vault/schema'
import { vaultFileExists } from '@/lib/vault/writer'
import type { ItemGitState } from '@/types/items'
import type { Item } from '@/types/vault'

// Git guesses renames from similar text, so the id has to match too
const isRenamedItem = async (
  git: GitService,
  { id }: Item,
  path: string,
): Promise<boolean> => {
  const { renamed } = await git.status()
  const from = renamed.find((rename) => rename.to === path)?.from
  if (!from) return false

  const { data } = parseFrontmatter(await git.fileAtRevision(from, 'HEAD'))
  return itemFrontmatterSchema.safeParse(data).data?.id === id
}

const pathGitState = async (
  git: GitService,
  path: string,
): Promise<ItemGitState> => {
  if (!(await git.isInLastCommit(path))) return 'new'
  return (await git.hasChanges(path)) ? 'changed' : 'saved'
}

// What a delete would lose. It reads, and never writes
export const getItemGitState = async (id: string): Promise<ItemGitState> => {
  const root = await resolveVaultPath()
  const vault = await readVault(root)

  const item = vault.items.find((entry) => entry.id === id)
  const path = vault.itemPaths.get(id)

  if (!item || !path) {
    throw new VaultError('ITEM_NOT_FOUND', 'That item no longer exists.')
  }

  const assetPath = assetPathFor(item.type, path)
  // A missing image or file has nothing left to lose
  const paths =
    assetPath && (await vaultFileExists(root, assetPath))
      ? [path, assetPath]
      : [path]

  try {
    const git = createGitService(root)
    if (await isRenamedItem(git, item, path)) return 'changed'

    const states = await Promise.all(
      paths.map((entry) => pathGitState(git, entry)),
    )

    if (states.includes('new')) return 'new'
    return states.includes('changed') ? 'changed' : 'saved'
  } catch (error) {
    // Also without a repository
    if (error instanceof GitError) return 'unknown'
    throw error
  }
}
