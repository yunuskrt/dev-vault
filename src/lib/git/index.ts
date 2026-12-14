import 'server-only'

import { cache } from 'react'

import { describeForLog, messageFor, toGitError } from '@/lib/git/errors'
import {
  checkRepository,
  createGitService,
  isGitInstalled,
} from '@/lib/git/simple-git-service'
import { readGitOperation } from '@/lib/git/repo-state'
import type { GitErrorCode, GitStatusResult } from '@/lib/git/types'
import { resolveVaultPath } from '@/lib/vault/config'

const failure = (code: GitErrorCode): GitStatusResult => ({
  ok: false,
  code,
  message: messageFor(code),
})

// Never throws for a Git error: each one is a state the sidebar shows
export const loadGitStatus = cache(async (): Promise<GitStatusResult> => {
  const root = await resolveVaultPath()

  if (!(await isGitInstalled(root))) {
    return failure('GIT_NOT_INSTALLED')
  }

  // Per request, so `git init` or a new identity shows up on reload
  const { isRepo, hasIdentity } = await checkRepository(root)

  if (!isRepo) return failure('NOT_A_REPOSITORY')
  if (!hasIdentity) return failure('IDENTITY_UNSET')

  const git = createGitService(root)

  try {
    const [status, commits, remotes, operation] = await Promise.all([
      git.status(),
      git.log({ limit: 1 }),
      git.remotes(),
      readGitOperation(root),
    ])

    return {
      ok: true,
      status,
      lastCommit: commits[0] ?? null,
      hasRemote: remotes.length > 0,
      operation,
    }
  } catch (error) {
    const gitError = toGitError(error)
    console.error(`[devvault] git status failed: ${describeForLog(error)}`)
    return { ok: false, code: gitError.code, message: gitError.message }
  }
})
