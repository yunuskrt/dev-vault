import type { MetadataRoute } from 'next'

import { DOCS_HOME, DOCS_TOPICS, topicHref } from '@/lib/docs'
import { SITE_URL } from '@/lib/links'

// A static export writes the sitemap once, at build time
export const dynamic = 'force-static'

const fullUrl = (path: string) => new URL(path.slice(1), SITE_URL).href

const sitemap = (): MetadataRoute.Sitemap => [
  { url: SITE_URL },
  { url: fullUrl(DOCS_HOME) },
  ...DOCS_TOPICS.map((topic) => ({ url: fullUrl(topicHref(topic.slug)) })),
]

export default sitemap
