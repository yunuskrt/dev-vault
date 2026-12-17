// What the package may hold, apart so the unit tests can reach it

const REQUIRED = ['bin/devvault.js', 'dist/cli.js', '.next/BUILD_ID']

const FORBIDDEN = [
  /^\.next\/(cache|dev|node_modules)\//,
  /^(src|e2e|context|scripts)\//,
  /(^|\/)\.env/,
]

// Shorter values, such as `true`, would be found everywhere
const MIN_SECRET_LENGTH = 8

export const checkFileList = (
  paths: string[],
): { missing: string[]; forbidden: string[] } => ({
  missing: REQUIRED.filter((file) => !paths.includes(file)),
  forbidden: paths.filter((file) =>
    FORBIDDEN.some((pattern) => pattern.test(file)),
  ),
})

// Text the repository already holds, such as `~/devvault`, is no secret
export const splitSecrets = (
  values: Record<string, string>,
  tracked: Buffer[],
): { search: string[]; skipped: string[] } => {
  const entries = Object.entries(values).filter(
    ([, value]) => value.length >= MIN_SECRET_LENGTH,
  )
  const isPublic = (value: string) =>
    tracked.some((bytes) => bytes.includes(value))
  return {
    search: entries.filter(([, value]) => !isPublic(value)).map(([, v]) => v),
    skipped: entries.filter(([, value]) => isPublic(value)).map(([n]) => n),
  }
}

// JSON doubles the backslashes of Windows, and some tools write `/` there
const spellingsOf = (folder: string): string[] => [
  ...new Set([
    folder,
    JSON.stringify(folder).slice(1, -1),
    folder.replaceAll('\\', '/'),
  ]),
]

// A short one, such as `/root`, would be found in other people's code
export const buildPaths = (folders: string[]): string[] =>
  folders
    .filter((folder) => folder.length >= MIN_SECRET_LENGTH)
    .flatMap(spellingsOf)

// `.` is the folder the app is started in, which is the package
export const withoutBuildPath = (text: string, root: string): string =>
  spellingsOf(root).reduce((rest, path) => rest.replaceAll(path, '.'), text)

// Names the files only: printing a value would leak it
export const findLeaks = (
  files: { name: string; bytes: Buffer }[],
  secrets: string[],
): string[] =>
  files
    .filter(({ bytes }) => secrets.some((secret) => bytes.includes(secret)))
    .map(({ name }) => name)
