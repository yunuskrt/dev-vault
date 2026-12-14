import { extensionOf } from '@/lib/file-types'

export type LanguageOption = {
  value: string
  label: string
}

// Not a highlighter language, so the drawer shows it without colours
export const PLAIN_TEXT = 'text'

// The values are the highlighter's names, which the drawer colours by
export const LANGUAGES: readonly LanguageOption[] = [
  { value: PLAIN_TEXT, label: 'Plain text' },
  { value: 'bash', label: 'Bash' },
  { value: 'c', label: 'C' },
  { value: 'cpp', label: 'C++' },
  { value: 'csharp', label: 'C#' },
  { value: 'css', label: 'CSS' },
  { value: 'dart', label: 'Dart' },
  { value: 'diff', label: 'Diff' },
  { value: 'docker', label: 'Dockerfile' },
  { value: 'go', label: 'Go' },
  { value: 'graphql', label: 'GraphQL' },
  { value: 'html', label: 'HTML' },
  { value: 'java', label: 'Java' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'json', label: 'JSON' },
  { value: 'jsx', label: 'JSX' },
  { value: 'kotlin', label: 'Kotlin' },
  { value: 'lua', label: 'Lua' },
  { value: 'markdown', label: 'Markdown' },
  { value: 'php', label: 'PHP' },
  { value: 'powershell', label: 'PowerShell' },
  { value: 'python', label: 'Python' },
  { value: 'ruby', label: 'Ruby' },
  { value: 'rust', label: 'Rust' },
  { value: 'scss', label: 'SCSS' },
  { value: 'sql', label: 'SQL' },
  { value: 'swift', label: 'Swift' },
  { value: 'toml', label: 'TOML' },
  { value: 'tsx', label: 'TSX' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'xml', label: 'XML' },
  { value: 'yaml', label: 'YAML' },
]

const LANGUAGE_BY_EXTENSION: Record<string, string> = {
  '.bash': 'bash',
  '.sh': 'bash',
  '.zsh': 'bash',
  '.c': 'c',
  '.h': 'c',
  '.cc': 'cpp',
  '.cpp': 'cpp',
  '.cxx': 'cpp',
  '.hpp': 'cpp',
  '.cs': 'csharp',
  '.css': 'css',
  '.dart': 'dart',
  '.diff': 'diff',
  '.patch': 'diff',
  '.dockerfile': 'docker',
  '.go': 'go',
  '.gql': 'graphql',
  '.graphql': 'graphql',
  '.htm': 'html',
  '.html': 'html',
  '.java': 'java',
  '.cjs': 'javascript',
  '.js': 'javascript',
  '.mjs': 'javascript',
  '.json': 'json',
  '.jsx': 'jsx',
  '.kt': 'kotlin',
  '.kts': 'kotlin',
  '.lua': 'lua',
  '.markdown': 'markdown',
  '.md': 'markdown',
  '.php': 'php',
  '.ps1': 'powershell',
  '.py': 'python',
  '.rb': 'ruby',
  '.rs': 'rust',
  '.scss': 'scss',
  '.sql': 'sql',
  '.swift': 'swift',
  '.toml': 'toml',
  '.tsx': 'tsx',
  '.cts': 'typescript',
  '.mts': 'typescript',
  '.ts': 'typescript',
  '.svg': 'xml',
  '.xml': 'xml',
  '.yaml': 'yaml',
  '.yml': 'yaml',
}

// By its ending only. `Dockerfile` is the one name without one
export const languageForFile = (name: string): string =>
  name.toLowerCase() === 'dockerfile'
    ? 'docker'
    : (LANGUAGE_BY_EXTENSION[extensionOf(name)] ?? PLAIN_TEXT)
