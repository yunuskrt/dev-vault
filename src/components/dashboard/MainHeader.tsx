import React from 'react'
import HeaderSearch from '@/components/dashboard/main-header/HeaderSearch'

type Props = {
  title: string
  subtitle: string
  description?: string
  // Next to the title, such as a menu or a button
  actions?: React.ReactNode
  // A page with an item drawer opens a search result in it
  hasItemDrawer?: boolean
}

const MainHeader = ({
  title,
  subtitle,
  description,
  actions,
  hasItemDrawer = false,
}: Props) => {
  return (
    <div className="border-b border-border px-6 py-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold wrap-anywhere">{title}</h1>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>
        {actions}
      </div>
      {description && (
        <p className="mt-2 max-w-prose text-sm wrap-anywhere whitespace-pre-line">
          {description}
        </p>
      )}
      <HeaderSearch hasItemDrawer={hasItemDrawer} />
    </div>
  )
}

export default MainHeader
