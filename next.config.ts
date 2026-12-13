import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  experimental: {
    // Keeps Next.js upgrade instructions for AI agents out of AGENTS.md
    agentUpgrade: false,
  },
}

export default nextConfig
