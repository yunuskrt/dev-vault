import { VaultError } from '@/lib/errors'
import { describeForLog, GitError } from '@/lib/git/errors'
import { FILE_TOO_LARGE_MESSAGE, MAX_UPLOAD_BYTES } from '@/lib/file-types'
import { parseTags, titleFromFileName } from '@/lib/item-form'
import { firstIssue, uploadSchema } from '@/lib/item-input'
import { isLocalRequest } from '@/lib/local-host'
import { VAULT_SWITCHED_MESSAGE } from '@/lib/messages'
import { isSameOrigin } from '@/lib/same-origin'
import { createAssetItem } from '@/lib/vault/mutations'
import { readOpenVault } from '@/lib/vault/vault-list'

const jsonError = (message: string, status: number): Response =>
  Response.json({ success: false, error: message }, { status })

const field = (form: FormData, name: string): string | undefined => {
  const value = form.get(name)
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

// One entry each, as an id may hold a comma
const ids = (form: FormData, name: string): string[] =>
  form
    .getAll(name)
    .flatMap((entry) => (typeof entry === 'string' ? [entry.trim()] : []))
    .filter(Boolean)

const openVaultKey = async (): Promise<string | null> => {
  try {
    return (await readOpenVault()).key
  } catch {
    return null
  }
}

export const POST = async (request: Request): Promise<Response> => {
  // The proxy skips uploads, so the host is checked here
  if (!isLocalRequest(request.headers) || !isSameOrigin(request)) {
    return jsonError("This upload didn't come from DevVault.", 403)
  }

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return jsonError('Expected a multipart form upload.', 400)
  }

  // Sent by the page, which may show a vault opened from the terminal since
  const shownVault = field(form, 'vaultKey')
  if (shownVault && shownVault !== (await openVaultKey())) {
    return jsonError(VAULT_SWITCHED_MESSAGE, 409)
  }

  const upload = form.get('file')
  if (!(upload instanceof File) || upload.size === 0) {
    return jsonError('No file was uploaded.', 400)
  }

  if (upload.size > MAX_UPLOAD_BYTES) {
    return jsonError(FILE_TOO_LARGE_MESSAGE, 413)
  }

  const fields = uploadSchema.safeParse({
    title: field(form, 'title') ?? titleFromFileName(upload.name),
    description: field(form, 'description'),
    tags: parseTags(field(form, 'tags') ?? ''),
    collectionIds: ids(form, 'collectionIds'),
  })
  if (!fields.success) return jsonError(firstIssue(fields.error), 400)

  // A pasted or dropped image goes to `images/` without being told to
  const requested = field(form, 'type')
  const type =
    requested === 'image' || requested === 'file'
      ? requested
      : upload.type.startsWith('image/')
        ? 'image'
        : 'file'

  try {
    const { data, paths } = await createAssetItem({
      ...fields.data,
      type,
      fileName: upload.name,
      bytes: new Uint8Array(await upload.arrayBuffer()),
      signal: request.signal,
    })

    return Response.json({
      success: true,
      data: { item: data, path: paths[0] },
    })
  } catch (error) {
    if (error instanceof VaultError || error instanceof GitError) {
      return jsonError(error.message, 400)
    }

    console.error(`[devvault] upload failed: ${describeForLog(error)}`)
    return jsonError('The upload could not be saved to your vault.', 500)
  }
}
