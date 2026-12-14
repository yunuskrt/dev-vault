// One wording for the app and the CLI, so a vault's history reads the same

import { pluralize } from '@/lib/format'
import type { ItemTypeId } from '@/types/vault'

export type CommitVerb = 'Add' | 'Update' | 'Delete'

export type CommitSubject = ItemTypeId | 'collection'

// Cut, not wrapped. The item's own file keeps the full title
const MAX_TITLE = 60

const truncate = (title: string): string =>
  title.length <= MAX_TITLE
    ? title
    : `${title.slice(0, MAX_TITLE - 1).trimEnd()}…`

// A line break in the title would push the rest into the commit body
export const buildCommitMessage = (
  verb: CommitVerb,
  subject: CommitSubject,
  title: string,
): string =>
  `${verb} ${subject}: ${truncate(title.replace(/\s+/g, ' ').trim())}`

// "files", not "items": collections and the config are counted too
export const buildBatchCommitMessage = (fileCount: number): string =>
  `Update vault: ${pluralize(fileCount, 'file')}`
