import { Document, parse, visit } from 'yaml'

// Unchanged data must give the same bytes: code-notes.md § Frontmatter

export type ParsedFile = {
  // Not checked yet: run it through a Zod schema first
  data: unknown
  body: string
}

// No `m` flag, so a `---` line further down never counts as the start
const FRONTMATTER = /^---\n(?:([\s\S]*?)\n)?---[ \t]*(?:\n|$)/

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

// A file without a `---` block is all body, not an error
export const parseFrontmatter = (raw: string): ParsedFile => {
  const match = FRONTMATTER.exec(raw)
  if (!match) return { data: {}, body: raw }

  const yamlText = match[1] ?? ''
  const parsed = yamlText.trim() === '' ? {} : parse(yamlText)

  return {
    data: isRecord(parsed) ? parsed : {},
    // Removes what the serializer adds, so the body comes back the same
    body: raw.slice(match[0].length).replace(/^\n/, '').replace(/\s+$/, ''),
  }
}

// Or they would be written as `null`
const withoutUndefined = (data: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(data).filter(([, value]) => value !== undefined),
  )

// Keeps the caller's key order, which `toItemFrontmatter` decides
export const serializeFrontmatter = (
  data: Record<string, unknown>,
  body: string,
): string => {
  const doc = new Document(withoutUndefined(data))

  // Short lists stay on one line, so a change is one line in Git
  visit(doc, {
    Seq(_key, node) {
      node.flow = true
    },
  })

  // `lineWidth: 0` keeps long text on one line, so a change is one line too
  const yamlText = doc.toString({ lineWidth: 0, flowCollectionPadding: false })
  const trimmedBody = body.replace(/\s+$/, '')

  return trimmedBody
    ? `---\n${yamlText}---\n\n${trimmedBody}\n`
    : `---\n${yamlText}---\n`
}
