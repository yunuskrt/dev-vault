import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Or the build links it from .next/node_modules, which npm doesn't pack
  transpilePackages: ['shiki'],
  experimental: {
    // Keeps Next.js upgrade instructions for AI agents out of AGENTS.md
    agentUpgrade: false,
    serverActions: {
      // ITEM_LIMITS.content at up to 3 bytes a character, plus JSON
      bodySizeLimit: '4mb',
    },
  },
}

export default nextConfig
