import fs from 'node:fs/promises'

import { VaultError } from '@/lib/errors'
import { resolveInVault } from '@/lib/filesystem/paths'
import { GitError } from '@/lib/git/errors'
import { safeAssetName, uniqueAssetName } from '@/lib/vault/assets'
import { resolveVaultPath } from '@/lib/vault/config'
import { TYPE_DIRECTORIES } from '@/lib/vault/layout'
import { createItem, stageVaultPaths } from '@/lib/vault/mutations'
import { deleteFiles } from '@/lib/vault/writer'
import type { ItemTypeId } from '@/types/vault'

// The asset is removed again if its `.md` file can't be written

const MAX_BYTES = 25 * 1024 * 1024

const jsonError = (message: string, status: number): Response =>
  Response.json({ success: false, error: message }, { status })

const field = (form: FormData, name: string): string | undefined => {
  const value = form.get(name)
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

const list = (form: FormData, name: string): string[] | undefined => {
  const raw = field(form, name)
  return raw
    ? raw
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean)
    : undefined
}

export const POST = async (request: Request): Promise<Response> => {
  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return jsonError('Expected a multipart form upload.', 400)
  }

  const upload = form.get('file')
  if (!(upload instanceof File) || upload.size === 0) {
    return jsonError('No file was uploaded.', 400)
  }

  if (upload.size > MAX_BYTES) {
    return jsonError('That file is larger than the 25MB limit.', 413)
  }

  // A pasted or dropped image goes to `images/` without being told to
  const requested = field(form, 'type')
  const type: ItemTypeId =
    requested === 'image' || requested === 'file'
      ? requested
      : upload.type.startsWith('image/')
        ? 'image'
        : 'file'

  let unclaimedAsset: string | undefined

  try {
    const root = await resolveVaultPath()
    const directory = TYPE_DIRECTORIES[type]

    const existing = await fs
      .readdir(resolveInVault(root, directory))
      .catch(() => [] as string[])
    const taken = new Set(existing)

    const fileName = uniqueAssetName(safeAssetName(upload.name), (candidate) =>
      taken.has(candidate),
    )

    const assetPath = `${directory}/${fileName}`
    unclaimedAsset = assetPath

    const bytes = Buffer.from(await upload.arrayBuffer())
    await fs.mkdir(resolveInVault(root, directory), { recursive: true })
    await fs.writeFile(resolveInVault(root, assetPath), bytes)

    const { data } = await createItem({
      type,
      title: field(form, 'title') ?? upload.name,
      description: field(form, 'description'),
      collectionIds: list(form, 'collectionIds'),
      tags: list(form, 'tags'),
      fileName,
    })
    unclaimedAsset = undefined

    // The sidecar was staged by `createItem`; the asset it describes was not.
    await stageVaultPaths([assetPath])

    return Response.json({
      success: true,
      data: { item: data, path: assetPath },
    })
  } catch (error) {
    if (unclaimedAsset) {
      const root = await resolveVaultPath().catch(() => null)
      // A failed cleanup must not hide the real error
      if (root) await deleteFiles(root, [unclaimedAsset]).catch(() => undefined)
    }

    if (error instanceof VaultError || error instanceof GitError) {
      return jsonError(error.message, 400)
    }

    console.error('[devvault] upload failed')
    return jsonError('The upload could not be saved to your vault.', 500)
  }
}
