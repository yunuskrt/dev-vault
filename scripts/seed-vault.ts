// Writes files only. It never runs `git init` and never commits

import fs from 'node:fs/promises'
import path from 'node:path'

import { resolveInVault } from '@/lib/filesystem/paths'
import { writeTextFile } from '@/lib/filesystem/read-write'
import { serializeFrontmatter } from '@/lib/markdown/frontmatter'
import { collections, items } from './seed-data'
import {
  CONFIG_PATH,
  collectionFilePath,
  itemFilePath,
  vaultGitignore,
} from '@/lib/vault/layout'
import {
  itemBody,
  toCollectionFrontmatter,
  toItemFrontmatter,
} from '@/lib/vault/schema'
import { resolveVaultPath } from '@/lib/vault/config'

type SeedOptions = { force?: boolean }

// Hidden files don't count, so a fresh `git init` can be seeded
const hasContent = async (root: string): Promise<boolean> => {
  const entries = await fs.readdir(root)
  return entries.some((entry) => !entry.startsWith('.'))
}

export const seedVault = async (
  root: string,
  { force = false }: SeedOptions = {},
): Promise<string[]> => {
  if (!force && (await hasContent(root))) {
    throw new Error(
      'The vault already has content. Re-run with --force to overwrite it.',
    )
  }

  const written: string[] = []

  const write = async (relative: string, contents: string) => {
    await writeTextFile(root, relative, contents)
    written.push(relative)
  }

  for (const collection of collections) {
    const file = collectionFilePath(collection.id)

    await write(
      file,
      serializeFrontmatter(
        toCollectionFrontmatter(collection),
        collection.description ?? '',
      ),
    )

    // An empty collection takes its date from the file, so set the file's time
    const stamp = new Date(collection.updatedAt)
    await fs.utimes(resolveInVault(root, file), stamp, stamp)
  }

  for (const item of items) {
    const fileName = 'fileName' in item ? item.fileName : undefined
    await write(
      itemFilePath(item.type, item.id, fileName),
      serializeFrontmatter(toItemFrontmatter(item), itemBody(item)),
    )
  }

  await write(
    CONFIG_PATH,
    `${JSON.stringify(
      {
        schemaVersion: 1,
        name: path.basename(root),
        autoCommit: false,
        defaultBranch: 'main',
      },
      null,
      2,
    )}\n`,
  )

  await write('.gitignore', vaultGitignore())

  return written
}

const main = async () => {
  const force = process.argv.includes('--force')
  const root = await resolveVaultPath()
  const written = await seedVault(root, { force })

  console.log(`Seeded ${written.length} files into the vault.`)
}

// Not when the tests import this file
if (process.argv[1]?.endsWith('seed-vault.ts')) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  })
}
