import type { DocsTopic } from '@/types/docs'

export const DOCS_HOME = '/docs/'

// In the sidebar's order: context/website-overview.md § Docs topics
export const DOCS_TOPICS: readonly DocsTopic[] = [
  {
    slug: 'install',
    title: 'Install',
    description: 'What DevVault needs, and how to install and remove it.',
  },
  {
    slug: 'setup',
    title: 'Set up a vault',
    description: 'Create a vault, use a folder that you have, or clone one.',
  },
  {
    slug: 'start',
    title: 'Start the app',
    description: 'Run DevVault in your browser, and stop it.',
  },
  {
    slug: 'items',
    title: 'Items',
    description:
      'The seven types of item, and how to make, edit and delete one.',
  },
  {
    slug: 'files',
    title: 'Files and images',
    description:
      'Add images and files, import many at once, and download them.',
  },
  {
    slug: 'collections',
    title: 'Collections',
    description: 'Group items of any type, and put one item in several groups.',
  },
  {
    slug: 'search',
    title: 'Search and the palette',
    description: 'Find any item from the search box, or press Ctrl+K.',
  },
  {
    slug: 'git',
    title: 'Git and sync',
    description: 'Commit your changes, sync them, and settle a conflict.',
  },
  {
    slug: 'remotes',
    title: 'Remotes',
    description:
      'Connect your vault to GitHub or GitLab, and use it elsewhere.',
  },
  {
    slug: 'ai',
    title: 'AI features',
    description:
      'Add your OpenAI key, and what each AI button sends and saves.',
  },
  {
    slug: 'mcp',
    title: 'AI tools (MCP)',
    description: 'Let Claude Code and other AI tools search and save items.',
  },
  {
    slug: 'vaults',
    title: 'Several vaults',
    description: 'Add, switch and forget vaults, in the terminal or the app.',
  },
  {
    slug: 'vault-files',
    title: "Your vault's files",
    description: 'The folders of a vault, and what is in an item file.',
  },
  {
    slug: 'settings',
    title: 'Settings',
    description: 'The settings files, DEVVAULT_PATH and the code editor.',
  },
  {
    slug: 'commands',
    title: 'Commands',
    description: 'Every command and option, with what it does.',
  },
  {
    slug: 'troubleshooting',
    title: 'Troubleshooting',
    description: 'What a message means, and what to do about it.',
  },
]

export const topicHref = (slug: string) => `${DOCS_HOME}${slug}/`

export const findTopic = (slug: string) =>
  DOCS_TOPICS.find((topic) => topic.slug === slug)
