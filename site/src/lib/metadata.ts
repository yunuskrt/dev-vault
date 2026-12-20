import type { Metadata } from 'next'

import sharedImage from '@/assets/screenshots/opengraph-image.png'
import { BASE_PATH } from '@/lib/links'

export const SITE_NAME = 'DevVault'

const IMAGE = {
  url: sharedImage.src,
  width: sharedImage.width,
  height: sharedImage.height,
  alt: 'The DevVault dashboard: item counts, recent collections and pinned items',
}

type SharedMeta = {
  title: string
  description: string
  // From the site's root, such as '/docs/install/'
  path: string
}

// A page's own openGraph replaces the layout's, so each one is whole
export const sharedMetadata = ({
  title,
  description,
  path,
}: SharedMeta): Pick<Metadata, 'openGraph' | 'twitter'> => ({
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    url: `${BASE_PATH}${path}`,
    title,
    description,
    images: [IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title,
    description,
    images: [IMAGE],
  },
})

// The page's title, and the full one that a shared link shows
export const pageMetadata = ({
  title,
  description,
  path,
}: SharedMeta): Metadata => ({
  title,
  description,
  ...sharedMetadata({ title: `${title} · ${SITE_NAME}`, description, path }),
})
