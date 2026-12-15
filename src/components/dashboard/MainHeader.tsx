import React from 'react'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'

type Props = {
  title: string
  subtitle: string
  description?: string
  // Next to the title, such as a menu or a button
  actions?: React.ReactNode
}

const MainHeader = ({ title, subtitle, description, actions }: Props) => {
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
      <div className="relative mt-4">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label="Search"
          placeholder="Search content, titles, tags, types…"
          className="h-10 pl-9"
          readOnly
        />
      </div>
    </div>
  )
}

export default MainHeader
