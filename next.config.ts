import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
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
