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
    slug: 'commands',
    title: 'Commands',
    description: 'Every command and option, with what it does.',
  },
]

export const topicHref = (slug: string) => `${DOCS_HOME}${slug}/`

export const findTopic = (slug: string) =>
  DOCS_TOPICS.find((topic) => topic.slug === slug)
