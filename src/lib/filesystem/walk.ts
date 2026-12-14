import 'server-only'

import fs from 'node:fs/promises'
import path from 'node:path'

import { resolveInVault } from '@/lib/filesystem/paths'

// The dotfile rule below covers two of these. Named to be clear
const SKIPPED = new Set(['.git', '.devvault', 'node_modules'])

const isHidden = (name: string) => name.startsWith('.')

// Sorted, so the order is the same on every system
export const walkVault = async (root: string): Promise<string[]> => {
  const files: string[] = []

  const visit = async (relativeDir: string): Promise<void> => {
    const absoluteDir = resolveInVault(root, relativeDir)
    const entries = await fs.readdir(absoluteDir, { withFileTypes: true })

    for (const entry of entries) {
      if (isHidden(entry.name) || SKIPPED.has(entry.name)) continue

      const relative = relativeDir ? `${relativeDir}/${entry.name}` : entry.name

      if (entry.isDirectory()) {
        await visit(relative)
      } else if (entry.isFile()) {
        files.push(relative)
      }
    }
  }

  await visit('')

  return files.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
}

export const isMarkdown = (relative: string): boolean =>
  path.extname(relative).toLowerCase() === '.md'
