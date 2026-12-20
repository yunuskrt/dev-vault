import createMDX from '@next/mdx'
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'export',
  // GitHub Pages serves the site at yunuskrt.github.io/dev-vault/
  basePath: '/dev-vault',
  // So each page is a folder with index.html, which any static host serves
  trailingSlash: true,
  images: { unoptimized: true },
  // Or Next.js takes the app's lockfile, one folder up, as the root
  turbopack: { root: __dirname },
  experimental: {
    // Keeps Next.js upgrade instructions for AI agents out of AGENTS.md
    agentUpgrade: false,
  },
}

// Plugins are named as strings, as Turbopack can't take functions
const withMDX = createMDX({
  options: { remarkPlugins: ['remark-gfm'] },
})

export default withMDX(nextConfig)
