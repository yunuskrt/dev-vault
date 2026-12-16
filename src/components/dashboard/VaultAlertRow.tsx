'use client'

import React from 'react'
import { FileWarning, TriangleAlert } from 'lucide-react'

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { pluralize } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { VaultAlerts } from '@/types/dashboard'

type Props = {
  alerts: VaultAlerts
  collapsed: boolean
  onOpenConflicts: () => void
  onOpenIssues: () => void
}

// Not a toast: the user has to act on these, so they stay visible
const VaultAlertRow = ({
  alerts,
  collapsed,
  onOpenConflicts,
  onOpenIssues,
}: Props) => {
  const conflicts = alerts.conflicts.length
  const issues = alerts.issues.length

  if (conflicts === 0 && issues === 0) return null

  const rowClass = cn(
    'flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors',
    'hover:bg-sidebar-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
    collapsed && 'justify-center px-0',
  )

  return (
    <div className="shrink-0 space-y-1 border-t border-sidebar-border/60 px-3 py-2">
      {conflicts > 0 && (
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={onOpenConflicts}
              className={cn(rowClass, 'text-destructive')}
            >
              <TriangleAlert aria-hidden="true" className="size-3.5 shrink-0" />
              {/* Hidden, not removed, so the button keeps its name */}
              <span className={collapsed ? 'sr-only' : 'flex-1 truncate'}>
                {pluralize(conflicts, 'conflict')}
              </span>
            </button>
          </TooltipTrigger>
          <TooltipContent side={collapsed ? 'right' : 'top'}>
            {`Resolve ${pluralize(conflicts, 'conflicted file')} before committing.`}
          </TooltipContent>
        </Tooltip>
      )}

      {issues > 0 && (
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={onOpenIssues}
              className={cn(rowClass, 'text-warning-text')}
            >
              <FileWarning aria-hidden="true" className="size-3.5 shrink-0" />
              <span className={collapsed ? 'sr-only' : 'flex-1 truncate'}>
                {`${pluralize(issues, 'file')} need${issues === 1 ? 's' : ''} attention`}
              </span>
            </button>
          </TooltipTrigger>
          <TooltipContent side={collapsed ? 'right' : 'top'}>
            {`DevVault could not read ${pluralize(issues, 'file')} in your vault.`}
          </TooltipContent>
        </Tooltip>
      )}
    </div>
  )
}

export default VaultAlertRow
