import 'server-only'

import { VaultError } from '@/lib/errors'
import { safeAssetName, uniqueAssetName } from '@/lib/vault/assets'
import { TYPE_DIRECTORIES } from '@/lib/vault/layout'
import {
  queued,
  type MutationResult,
  type OpenVault,
} from '@/lib/vault/mutations/context'
import { assertNotIgnored, stage } from '@/lib/vault/mutations/git-steps'
import { addItem, type NewItemInput } from '@/lib/vault/mutations/items'
import { deleteFiles, takenNames, writeNewFile } from '@/lib/vault/writer'
import type { Item } from '@/types/vault'

// The caller may still have to remove the file it gets the name of
const writeAsset = async (
  { root, git }: OpenVault,
  directory: string,
  name: string,
  bytes: Uint8Array,
): Promise<string> => {
  const taken = await takenNames(root, directory)

  for (;;) {
    // The `.md` too: `a` would write its own over a file named `a.md`
    const fileName = uniqueAssetName(
      name,
      (candidate) => taken.has(candidate) || taken.has(`${candidate}.md`),
    )
    const path = `${directory}/${fileName}`

    await assertNotIgnored(git, [path, `${path}.md`])

    if (await writeNewFile(root, path, bytes)) return fileName
    // Another program was faster
    taken.add(fileName)
  }
}

export type NewAssetInput = Pick<
  NewItemInput,
  'title' | 'description' | 'collectionIds' | 'tags'
> & {
  type: 'image' | 'file'
  // As uploaded. It is cleaned before it becomes a path
  fileName: string
  bytes: Uint8Array
  // Aborted when the browser cancels or goes away
  signal?: AbortSignal
}

// The file and the `.md` that describes it: both are saved, or neither
export const createAssetItem = async ({
  fileName: rawName,
  bytes,
  signal,
  ...fields
}: NewAssetInput): Promise<MutationResult<Item>> =>
  queued(async (vault) => {
    const directory = TYPE_DIRECTORIES[fields.type]
    const fileName = await writeAsset(
      vault,
      directory,
      safeAssetName(rawName),
      bytes,
    )
    const assetPath = `${directory}/${fileName}`

    try {
      // Not earlier: after the last byte, the news comes a moment late
      if (signal?.aborted) {
        throw new VaultError('UPLOAD_CANCELLED', 'The upload was cancelled.')
      }

      const { data, paths, commit } = await addItem(vault, {
        ...fields,
        fileName,
      })
      await stage(vault.git, [assetPath])

      return { data, paths: [assetPath, ...paths], commit }
    } catch (error) {
      // A failed cleanup must not hide the real error
      await deleteFiles(vault.root, [assetPath]).catch(() => undefined)
      throw error
    }
  })
