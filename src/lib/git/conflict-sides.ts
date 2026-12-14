// Measured table: context/docs/git-vault-notes.md § Conflict sides

import type { ConflictSide, GitOperation } from '@/lib/git/types'

// Never 'ours': what Git calls "ours" is not always the user's version

// The numbers in `git show :2:<path>` and `git show :3:<path>`
export type ConflictStage = 2 | 3

// With null (failed autostash) HEAD is theirs, or Keep mine loses work
const headIsMine = (operation: GitOperation | null): boolean =>
  operation === 'merge' || operation === 'cherry-pick' || operation === 'revert'

export const stageFor = (
  operation: GitOperation | null,
  side: ConflictSide,
): ConflictStage => {
  const mine: ConflictStage = headIsMine(operation) ? 2 : 3
  return side === 'mine' ? mine : mine === 2 ? 3 : 2
}

// By definition `--ours` is stage 2 and `--theirs` is stage 3
export const checkoutFlagFor = (
  operation: GitOperation | null,
  side: ConflictSide,
): '--ours' | '--theirs' =>
  stageFor(operation, side) === 2 ? '--ours' : '--theirs'
