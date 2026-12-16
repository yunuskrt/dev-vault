import path from 'node:path'

import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      '@scripts': path.resolve(import.meta.dirname, 'scripts'),
      // Throws in plain Node: context/docs/code-notes.md § Server and browser
      'server-only': path.resolve(
        import.meta.dirname,
        'node_modules/server-only/empty.js',
      ),
    },
  },
  test: {
    environment: 'node',
    setupFiles: ['./vitest.setup.ts'],
    include: ['{src,eslint-rules}/**/*.test.ts'],
    // Git tests run past the 5s default on Windows, where Git starts slowly
    testTimeout: 30_000,
  },
})
