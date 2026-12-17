import 'server-only'

import type { SimpleGit } from 'simple-git'

// Null on a detached HEAD, and in the middle of a rebase
const currentRef = async (git: SimpleGit): Promise<string | null> =>
  (await git.raw(['symbolic-ref', '--quiet', 'HEAD'])).trim() || null

const upstreamOf = async (
  git: SimpleGit,
  ref: string,
  format: string,
): Promise<string> =>
  (await git.raw(['for-each-ref', `--format=%(${format})`, ref])).trim()

const hasRef = async (git: SimpleGit, ref: string): Promise<boolean> =>
  (await git.raw(['rev-parse', '--verify', '--quiet', ref])).trim() !== ''

const remoteNames = async (git: SimpleGit): Promise<string[]> =>
  (await git.getRemotes(false)).map(({ name }) => name)

const firstChoice = (names: string[], followed: string): string | null =>
  [followed, 'origin'].find((name) => names.includes(name)) ?? names[0] ?? null

// The one the branch follows, which need not be `origin`
export const remoteInUse = async (git: SimpleGit): Promise<string | null> => {
  const names = await remoteNames(git)
  const ref = await currentRef(git)
  const followed = ref ? await upstreamOf(git, ref, 'upstream:remotename') : ''
  return firstChoice(names, followed)
}

// Git then forgets which one the branch followed
export const remoteAfterRemoval = async (
  git: SimpleGit,
): Promise<string | null> => {
  const used = await remoteInUse(git)
  const others = (await remoteNames(git)).filter((name) => name !== used)
  return firstChoice(others, '')
}

// Why: context/docs/git-vault-notes.md § Adding a remote back
export const followBranch = async (
  git: SimpleGit,
  remote: string,
): Promise<void> => {
  const ref = await currentRef(git)
  if (!ref || !(await hasRef(git, 'HEAD'))) return
  if (await upstreamOf(git, ref, 'upstream')) return

  const branch = ref.replace('refs/heads/', '')
  const theirs = `refs/remotes/${remote}/${branch}`
  if (!(await hasRef(git, theirs))) return
  // Another history: the push fails and says so, as it always did
  if (!(await git.raw(['merge-base', 'HEAD', theirs])).trim()) return

  await git.raw(['branch', `--set-upstream-to=${remote}/${branch}`, branch])
}
