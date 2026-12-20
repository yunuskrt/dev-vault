import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

// The app's checks don't read these: code-notes.md § Skipping the checks
const isWithoutChecks = (file: string): boolean =>
  file.endsWith('.md') ||
  file.startsWith('.claude/') ||
  file.startsWith('site/')

const readOrNull = (file: string): Buffer | null => {
  try {
    return fs.readFileSync(file)
  } catch {
    return null
  }
}

const gitVersion = (): string =>
  execFileSync('git', ['--version'], { encoding: 'utf8' })

// Changes with any file, package or tool that can change a check's result
export const fingerprint = (root: string): string => {
  const listed = execFileSync(
    'git',
    ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
  )
  const files = [...new Set(listed.split('\0'))]
    .filter((file) => file && !isWithoutChecks(file))
    .sort()

  const hash = createHash('sha256')
  const add = (name: string, contents: Buffer) => {
    // With the length, so two files can't look like one
    hash.update(JSON.stringify([name, contents.length]))
    hash.update(contents)
  }

  const tools = `${process.version} ${process.platform} ${gitVersion()}`
  add('tools', Buffer.from(tools))
  // What is really installed, as the lockfile only says what should be
  const installed = 'node_modules/.package-lock.json'
  for (const file of [installed, ...files]) {
    // Git lists a deleted file until the commit, so a missing one is left out
    const contents = readOrNull(path.join(root, file))
    if (contents) add(file, contents)
  }

  return hash.digest('hex')
}
