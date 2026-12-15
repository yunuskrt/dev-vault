import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

// Follows imports: context/docs/code-notes.md § Server and browser

const SRC = path.resolve(import.meta.dirname, '..')

// These use the filesystem or Git, so no client file may reach them
const SERVER_ONLY_ROOTS = [
  'src/lib/vault/index.ts',
  'src/lib/vault/reader.ts',
  'src/lib/vault/config.ts',
  'src/lib/filesystem/read-write.ts',
  'src/lib/filesystem/walk.ts',
  'src/lib/git/index.ts',
  'src/lib/git/simple-git-service.ts',
  'src/lib/vault-alerts.ts',
  'src/lib/vault/git-state.ts',
  'src/lib/vault/open-external.ts',
  // The walk stops at npm packages, so it wouldn't see `openai` itself
  'src/lib/ai/client.ts',
  'src/lib/ai/config.ts',
]

const sourceFiles = (): string[] => {
  const out: string[] = []
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        if (entry.name !== 'node_modules') walk(full)
      } else if (
        /\.tsx?$/.test(entry.name) &&
        !/\.test\.tsx?$/.test(entry.name)
      ) {
        out.push(rel(full))
      }
    }
  }
  walk(SRC)
  return out.sort()
}

const rel = (abs: string) =>
  path.relative(path.dirname(SRC), abs).split(path.sep).join('/')

const resolveSpecifier = (spec: string, from: string): string | undefined => {
  let base: string
  if (spec.startsWith('@/')) {
    base = path.join(SRC, spec.slice(2))
  } else if (spec.startsWith('.')) {
    base = path.resolve(path.dirname(path.join(path.dirname(SRC), from)), spec)
  } else {
    return undefined // bare package specifier
  }

  const candidates = [
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, 'index.ts'),
    path.join(base, 'index.tsx'),
  ]
  const hit = candidates.find((c) => fs.existsSync(c))
  return hit ? rel(hit) : undefined
}

// `import type` is skipped, because it is gone after compiling
const valueImports = (source: string, from: string): string[] => {
  const targets: string[] = []
  const pattern =
    /(?:^|\n)\s*(?:import|export)(\s+type)?\s+([\s\S]*?)from\s+['"]([^'"]+)['"]/g

  for (const match of source.matchAll(pattern)) {
    const [, typeKeyword, clause, specifier] = match
    if (typeKeyword) continue

    const braced = clause.match(/\{([\s\S]*)\}/)
    const hasValueBinding = braced
      ? // a default/namespace binding before the brace is always a value
        clause.slice(0, clause.indexOf('{')).trim().replace(/,$/, '') !== '' ||
        braced[1]
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .some((s) => !s.startsWith('type '))
      : true

    if (!hasValueBinding) continue

    const resolved = resolveSpecifier(specifier, from)
    if (resolved) targets.push(resolved)
  }

  // `import('…')` loads later, but it still runs in the browser
  for (const [, specifier] of source.matchAll(
    /\bimport\(\s*['"]([^'"]+)['"]/g,
  )) {
    const resolved = resolveSpecifier(specifier, from)
    if (resolved) targets.push(resolved)
  }

  return targets
}

type Graph = {
  edges: Map<string, string[]>
  clients: string[]
  serverActions: Set<string>
}

const buildGraph = (): Graph => {
  const edges = new Map<string, string[]>()
  const clients: string[] = []
  const serverActions = new Set<string>()

  for (const file of sourceFiles()) {
    const source = fs.readFileSync(path.join(path.dirname(SRC), file), 'utf8')
    if (/^\s*['"]use client['"]/.test(source)) clients.push(file)
    if (/^\s*['"]use server['"]/.test(source)) serverActions.add(file)
    edges.set(file, valueImports(source, file))
  }

  return { edges, clients, serverActions }
}

// Returns the first chain it finds, for the message of a failed test
const findChain = (
  graph: Graph,
  start: string,
  target: string,
): string[] | undefined => {
  const queue: string[][] = [[start]]
  const seen = new Set<string>()

  while (queue.length > 0) {
    const chain = queue.shift() as string[]
    const node = chain[chain.length - 1]
    if (node === target) return chain
    if (seen.has(node)) continue
    seen.add(node)

    // The browser gets only a stub of this file, not what it imports
    if (node !== start && graph.serverActions.has(node)) continue

    for (const next of graph.edges.get(node) ?? []) {
      queue.push([...chain, next])
    }
  }

  return undefined
}

describe('client/server boundary', () => {
  const graph = buildGraph()

  it('finds the client components it is meant to police', () => {
    // A broken parser would vacuously pass every test below.
    expect(graph.clients.length).toBeGreaterThan(10)
    expect(graph.clients).toContain(
      'src/components/dashboard/SidebarContent.tsx',
    )
    expect(graph.clients).toContain(
      'src/components/dashboard/CollectionBrowser.tsx',
    )
  })

  it('resolves import chains at all', () => {
    // Shows that the search works, so "not found" below means something
    expect(
      findChain(graph, 'src/app/layout.tsx', 'src/lib/vault/reader.ts'),
    ).toEqual([
      'src/app/layout.tsx',
      'src/lib/dashboard-nav.ts',
      'src/lib/vault/index.ts',
      'src/lib/vault/reader.ts',
    ])
  })

  it('follows a component that is loaded later', () => {
    const drawer = 'src/components/dashboard/item-drawer'

    expect(
      findChain(
        graph,
        `${drawer}/ItemContent.tsx`,
        `${drawer}/markdown-view/MarkdownTable.tsx`,
      ),
    ).toEqual([
      `${drawer}/ItemContent.tsx`,
      `${drawer}/MarkdownContent.tsx`,
      `${drawer}/MarkdownView.tsx`,
      `${drawer}/markdown-view/MarkdownTable.tsx`,
    ])
  })

  it.each(SERVER_ONLY_ROOTS)('no client component reaches %s', (target) => {
    const offenders = graph.clients
      .map((client) => findChain(graph, client, target))
      .filter((chain): chain is string[] => chain !== undefined)
      .map((chain) => chain.join('\n    -> '))

    expect(offenders).toEqual([])
  })

  // Stopping there is safe only while the file says `'use server'`
  it('the actions module declares the boundary the walker relies on', () => {
    expect(graph.serverActions).toContain('src/actions/vault.ts')
  })

  it('a client component reaches the vault only through a Server Action', () => {
    // This chain is fine only because it goes through a `'use server'` file
    expect(
      findChain(graph, 'src/hooks/useSync.ts', 'src/actions/vault.ts'),
    ).toEqual(['src/hooks/useSync.ts', 'src/actions/vault.ts'])

    const withoutBoundary = { ...graph, serverActions: new Set<string>() }
    expect(
      findChain(
        withoutBoundary,
        'src/hooks/useSync.ts',
        'src/lib/git/simple-git-service.ts',
      ),
    ).toBeDefined()
  })

  it('the sidebar takes its nav as a prop rather than importing it', () => {
    const source = fs.readFileSync(
      path.join(SRC, 'components/dashboard/SidebarContent.tsx'),
      'utf8',
    )
    expect(source).not.toContain('dashboard-nav')
  })
})
