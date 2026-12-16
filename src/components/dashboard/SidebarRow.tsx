'use client'

import React from 'react'
import { cn } from '@/lib/utils'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import AppLink from '@/components/dashboard/AppLink'
import ColorDot from '@/components/dashboard/ColorDot'

type Props = {
  label: string
  count?: number
  collapsed: boolean
  href?: string
  active?: boolean
  icon?: React.ReactNode
  iconColor?: string
  dot?: boolean
  dotColor?: string
  onNavigate?: () => void
}

const SidebarRow = ({
  label,
  count,
  collapsed,
  href,
  active = false,
  icon,
  iconColor,
  dot = false,
  dotColor,
  onNavigate,
}: Props) => {
  const className = cn(
    'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors pointer-coarse:min-h-11',
    collapsed && 'relative justify-center px-0',
    active
      ? 'bg-sidebar-accent text-sidebar-accent-foreground'
      : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
  )

  const marker = dot ? (
    <ColorDot color={dotColor} />
  ) : iconColor ? (
    <span className="flex shrink-0 items-center" style={{ color: iconColor }}>
      {icon}
    </span>
  ) : (
    icon
  )

  const body = (
    <>
      {marker}
      {!collapsed && (
        <>
          <span className="flex-1 truncate text-left">{label}</span>
          {count !== undefined && (
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
              {count}
            </span>
          )}
        </>
      )}
    </>
  )

  const row = href ? (
    <AppLink
      href={href}
      className={className}
      aria-current={active ? 'page' : undefined}
      // Only an icon is left then, and a tooltip doesn't name a link
      aria-label={collapsed ? label : undefined}
      onClick={onNavigate}
      // Beside the icon, which stays in its place
      spinnerClassName={collapsed ? 'absolute right-0.5 size-3' : undefined}
    >
      {body}
    </AppLink>
  ) : (
    <div className={className}>{body}</div>
  )

  if (!collapsed) {
    return row
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>{row}</TooltipTrigger>
      <TooltipContent side="right">
        {count === undefined ? label : `${label} (${count})`}
      </TooltipContent>
    </Tooltip>
  )
}

export default SidebarRow
