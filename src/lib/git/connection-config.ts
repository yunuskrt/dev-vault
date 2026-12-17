import 'server-only'

import type { SimpleGit } from 'simple-git'

type Setting = { key: string; value: string }

// How Git reaches and logs in to a server. Git prints keys in lower case
const CONNECTION_KEY =
  /^(core\.(sshcommand|askpass|gitproxy)|(ssh|credential|http|url)\.)/

const quoted = (text: string): string =>
  `"${text.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`

const toSetting = (entry: string): Setting => {
  const end = entry.indexOf('\n')
  // A key with no value at all means true
  return end === -1
    ? { key: entry, value: 'true' }
    : { key: entry.slice(0, end), value: entry.slice(end + 1) }
}

const toLines = ({ key, value }: Setting): string => {
  const first = key.indexOf('.')
  const last = key.lastIndexOf('.')
  const part = first === last ? '' : ` ${quoted(key.slice(first + 1, last))}`
  return `[${key.slice(0, first)}${part}]\n\t${key.slice(last + 1)} = ${quoted(value)}\n`
}

// An empty value clears a list, or the user's own would count twice
const withResets = (settings: Setting[]): Setting[] => {
  const keys = new Set(settings.map(({ key }) => key))
  const lists = [...keys].filter((key) => key.endsWith('.extraheader'))
  if ([...keys].some((key) => key.startsWith('credential.'))) {
    lists.push('credential.helper')
  }
  return [...lists.map((key) => ({ key, value: '' })), ...settings]
}

// Why: context/docs/git-vault-notes.md § Changing a remote
export const connectionConfig = async (git: SimpleGit): Promise<string> => {
  const list = await git.raw(['config', '--includes', '--list', '-z'])
  const settings = list
    .split('\0')
    .filter((entry) => CONNECTION_KEY.test(entry))
    .map(toSetting)
  return withResets(settings).map(toLines).join('')
}
