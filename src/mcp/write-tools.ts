import 'server-only'

import type { McpServer } from '@modelcontextprotocol/server'
import { z } from 'zod'

import {
  collectionFieldsSchema,
  collectionNameSchema,
} from '@/lib/collection-input'
import {
  createItemSchema,
  descriptionSchema,
  updateItemSchema,
} from '@/lib/item-input'
import { loadVault } from '@/lib/vault'
import {
  createCollection,
  createItem,
  deleteItem,
  updateCollection,
  updateItem,
} from '@/lib/vault/mutations'
import type { VaultLoadResult } from '@/lib/vault/reader'
import { doneResult, errorResult, failureResult } from '@/mcp/results'
import {
  collectionOutputSchema,
  CREATABLE_TYPES,
  idSchema,
  itemOutputSchema,
  revisionSchema,
  toCollectionOutput,
  toItemOutput,
} from '@/mcp/schemas'

const WRITE = {
  readOnlyHint: false,
  destructiveHint: false,
  openWorldHint: false,
} as const

// `fileName` names an asset's file, and assets can't be made here
const createInputSchema = createItemSchema
  .omit({ fileName: true })
  .extend({ type: z.enum(CREATABLE_TYPES) })

// The revision is required here, unlike in the app's own form
const updateInputSchema = updateItemSchema
  .omit({ fileName: true })
  .extend({ id: idSchema, revision: revisionSchema })

// The vault's own setting may commit it after a pause
const UNCOMMITTED =
  'It is not committed yet: the user commits it, unless the vault commits on its own.'

// The app's form offers only real collections; a tool may make one up
const collectionProblem = (
  vault: VaultLoadResult,
  ids: readonly string[] = [],
): string | null => {
  const known = new Set(vault.collections.map(({ id }) => id))
  const unknown = ids.find((id) => !known.has(id))

  return unknown === undefined
    ? null
    : `No collection has the id \`${unknown}\`. Call list_collections, or make one with create_collection.`
}

// Their text belongs to their file, and get_item never shows it
const assetProblem = (
  vault: VaultLoadResult,
  id: string,
  patch: { content?: string; language?: string },
): string | null => {
  const item = vault.items.find((entry) => entry.id === id)
  const isAsset = item?.type === 'image' || item?.type === 'file'
  if (
    !isAsset ||
    (patch.content === undefined && patch.language === undefined)
  ) {
    return null
  }

  return `\`${id}\` is ${item.type === 'image' ? 'an image' : 'a file'}: its content and language come from its file and can't be set here.`
}

const registerCreateItem = (server: McpServer): void => {
  server.registerTool(
    'create_item',
    {
      title: 'Save a new item',
      description:
        'Saves a new snippet, prompt, note, command or link (type "url") in the vault. Snippets and commands take content and a language; prompts and notes take Markdown content; links take a url. Images and files need the app.',
      inputSchema: createInputSchema,
      outputSchema: z.object({ item: itemOutputSchema }),
      annotations: WRITE,
    },
    async (input) => {
      try {
        const problem = collectionProblem(
          await loadVault(),
          input.collectionIds,
        )
        if (problem) return errorResult(problem)

        const { data } = await createItem(input)
        return doneResult(
          `Saved the ${data.type} "${data.title}" as \`${data.id}\`. ${UNCOMMITTED}`,
          { item: toItemOutput(data) },
        )
      } catch (error) {
        return failureResult(error, 'create_item')
      }
    },
  )
}

const registerUpdateItem = (server: McpServer): void => {
  server.registerTool(
    'update_item',
    {
      title: 'Edit an item',
      description:
        'Changes the fields given and keeps the rest, including favorite and pinned. Needs the revision from get_item: if the item changed since, the edit is refused. Call get_item again before another edit.',
      inputSchema: updateInputSchema,
      outputSchema: z.object({ item: itemOutputSchema }),
      annotations: WRITE,
    },
    async ({ id, revision, ...patch }) => {
      try {
        const vault = await loadVault()
        const problem =
          collectionProblem(vault, patch.collectionIds) ??
          assetProblem(vault, id, patch)
        if (problem) return errorResult(problem)

        const { data } = await updateItem(id, patch, revision)
        return doneResult(`Saved \`${data.id}\`. ${UNCOMMITTED}`, {
          item: toItemOutput(data),
        })
      } catch (error) {
        return failureResult(error, 'update_item')
      }
    },
  )
}

const registerDeleteItem = (server: McpServer): void => {
  server.registerTool(
    'delete_item',
    {
      title: 'Delete an item',
      description:
        "Deletes an item, and an image's or file's own file with it. Needs the revision from get_item: if the item changed since, nothing is deleted. Ask the user first.",
      inputSchema: z.object({ id: idSchema, revision: revisionSchema }),
      outputSchema: z.object({ id: z.string() }),
      annotations: { ...WRITE, destructiveHint: true },
    },
    async ({ id, revision }) => {
      try {
        const { data } = await deleteItem(id, revision)
        return doneResult(`Deleted \`${data.id}\`. ${UNCOMMITTED}`, data)
      } catch (error) {
        return failureResult(error, 'delete_item')
      }
    },
  )
}

const registerCreateCollection = (server: McpServer): void => {
  server.registerTool(
    'create_collection',
    {
      title: 'Make a collection',
      description:
        'Makes a collection with a name, unique in the vault, and an optional description. Add items to it with update_item and its id in collectionIds.',
      inputSchema: collectionFieldsSchema,
      outputSchema: z.object({ collection: collectionOutputSchema }),
      annotations: WRITE,
    },
    async (input) => {
      try {
        const { data } = await createCollection(input)
        return doneResult(
          `Made the collection "${data.name}" as \`${data.id}\`. ${UNCOMMITTED}`,
          { collection: toCollectionOutput(data) },
        )
      } catch (error) {
        return failureResult(error, 'create_collection')
      }
    },
  )
}

const registerUpdateCollection = (server: McpServer): void => {
  server.registerTool(
    'update_collection',
    {
      title: 'Rename or describe a collection',
      description:
        "Changes a collection's name or description. Its id stays the same. An empty description removes it. Collections are deleted in the app only.",
      inputSchema: z.object({
        id: z.string().min(1).max(200).describe('The collection id'),
        name: collectionNameSchema.optional(),
        description: descriptionSchema,
      }),
      outputSchema: z.object({ collection: collectionOutputSchema }),
      annotations: WRITE,
    },
    async ({ id, ...patch }) => {
      try {
        const { data } = await updateCollection(id, patch)
        return doneResult(
          `Saved the collection \`${data.id}\`. ${UNCOMMITTED}`,
          {
            collection: toCollectionOutput(data),
          },
        )
      } catch (error) {
        return failureResult(error, 'update_collection')
      }
    },
  )
}

export const registerWriteTools = (server: McpServer): void => {
  registerCreateItem(server)
  registerUpdateItem(server)
  registerDeleteItem(server)
  registerCreateCollection(server)
  registerUpdateCollection(server)
}
