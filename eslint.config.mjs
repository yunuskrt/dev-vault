import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'
import prettier from 'eslint-config-prettier/flat'

import devvault from './eslint-rules/short-comments.mjs'

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ['**/*.{ts,tsx,mts}'],
    rules: {
      // The component template keeps an empty Props type
      '@typescript-eslint/no-empty-object-type': [
        'error',
        { allowWithName: '^Props$' },
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'react/no-multi-comp': 'error',
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^\\.{1,2}($|/(?!.*\\.module\\.css$|globals\\.css$))',
              message: 'Use the @/ or @scripts/ alias.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.{ts,tsx,mts,mjs}'],
    plugins: { devvault },
    rules: { 'devvault/short-comments': 'error' },
  },
  {
    // Plain CommonJS that any Node can read, so it can refuse an old one
    files: ['bin/**/*.js'],
    languageOptions: { sourceType: 'commonjs' },
    plugins: { devvault },
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
      'devvault/short-comments': 'error',
    },
  },
  {
    files: ['src/components/ui/**'],
    rules: {
      'devvault/short-comments': 'off',
      'react/no-multi-comp': 'off',
    },
  },
  prettier,
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'playwright-report/**',
    'test-results/**',
    'next-env.d.ts',
    'dist/**',
    // The website, which has a config of its own
    'site/**',
  ]),
])

export default eslintConfig
