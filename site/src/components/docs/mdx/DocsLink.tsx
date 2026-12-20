import React from 'react'
import Link from 'next/link'

type Props = React.ComponentProps<'a'>

const LINK =
  'rounded-sm text-primary-text underline underline-offset-4 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none'

const DocsLink = ({ href = '', children }: Props) => {
  // Link adds the base path that GitHub Pages needs
  if (href.startsWith('/')) {
    return (
      <Link href={href} className={LINK}>
        {children}
      </Link>
    )
  }

  return (
    <a href={href} className={LINK}>
      {children}
    </a>
  )
}

export default DocsLink
