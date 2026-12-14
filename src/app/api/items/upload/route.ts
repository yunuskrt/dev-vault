import { VaultError } from '@/lib/errors'
import { describeForLog, GitError } from '@/lib/git/errors'
import { parseTags } from '@/lib/item-form'
import { firstIssue, uploadSchema } from '@/lib/item-input'
import { ITEM_LIMITS } from '@/lib/item-limits'
import { isSameOrigin } from '@/lib/same-origin'
import { createAssetItem } from '@/lib/vault/mutations'

const MAX_BYTES = 25 * 1024 * 1024

const jsonError = (message: string, status: number): Response =>
  Response.json({ success: false, error: message }, { status })

const field = (form: FormData, name: string): string | undefined => {
  const value = form.get(name)
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

const list = (form: FormData, name: string): string[] | undefined =>
  field(form, name)
    ?.split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)

// Cut, not refused: the user never typed it
const titleFromName = (name: string): string =>
  name
    .slice(0, ITEM_LIMITS.title)
    // The first half of an emoji that was cut in two
    .replace(/[\uD800-\uDBFF]$/, '')

export const POST = async (request: Request): Promise<Response> => {
  if (!isSameOrigin(request)) {
    return jsonError("This upload didn't come from DevVault.", 403)
  }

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

  const fields = uploadSchema.safeParse({
    title: field(form, 'title') ?? titleFromName(upload.name),
    description: field(form, 'description'),
    tags: parseTags(field(form, 'tags') ?? ''),
    collectionIds: list(form, 'collectionIds'),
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
