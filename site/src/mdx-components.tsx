import type { MDXComponents } from 'mdx/types'

import CodeFence from '@/components/docs/mdx/CodeFence'
import DocsLink from '@/components/docs/mdx/DocsLink'
import DocsTable from '@/components/docs/mdx/DocsTable'

// The rest of the look comes from Prose, around each page
const components: MDXComponents = {
  pre: CodeFence,
  a: DocsLink,
  table: DocsTable,
}

export const useMDXComponents = (): MDXComponents => components
