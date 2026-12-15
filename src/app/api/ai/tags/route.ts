import { aiItemSchema } from '@/lib/ai/item-text'
import { aiRoute } from '@/lib/ai/route'
import { suggestTags, VAULT_TAGS_SENT } from '@/lib/ai/tags'
import { listVaultTags } from '@/lib/vault/tags'
import type { AiTags } from '@/types/ai'

export const POST = (request: Request): Promise<Response> =>
  aiRoute(request, aiItemSchema, async (item, signal): Promise<AiTags> => {
    const vaultTags = (await listVaultTags())
      .slice(0, VAULT_TAGS_SENT)
      .map(({ tag }) => tag)
    return { tags: await suggestTags(item, vaultTags, signal) }
  })
