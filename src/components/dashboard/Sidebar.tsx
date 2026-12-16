'use client'

import React from 'react'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import SidebarContent from '@/components/dashboard/SidebarContent'
import type { GitPanelState, SidebarNav, VaultAlerts } from '@/types/dashboard'

type Props = {
  nav: SidebarNav
  git: GitPanelState
  alerts: VaultAlerts
  // Null until the user chooses: the rail below `lg`, full from there
  collapsed: boolean | null
  mobileOpen: boolean
  onCollapsedChange: (collapsed: boolean) => void
  onMobileOpenChange: (open: boolean) => void
  onOpenConflicts: () => void
  onOpenIssues: () => void
}

const Sidebar = ({
  nav,
  git,
  alerts,
  collapsed,
  mobileOpen,
  onCollapsedChange,
  onMobileOpenChange,
  onOpenConflicts,
  onOpenIssues,
}: Props) => {
  const desktop = (isCollapsed: boolean, shownClass: string) => (
    <aside
      className={cn(
        'hidden shrink-0 border-r border-sidebar-border transition-[width] duration-200',
        isCollapsed ? 'w-16' : 'w-64',
        shownClass,
      )}
    >
      <SidebarContent
        nav={nav}
        git={git}
        alerts={alerts}
        collapsed={isCollapsed}
        onToggle={() => onCollapsedChange(!isCollapsed)}
        onOpenConflicts={onOpenConflicts}
        onOpenIssues={onOpenIssues}
      />
    </aside>
  )

  return (
    <>
      {/* One per width, so the first paint fits before any choice */}
      {desktop(collapsed ?? true, 'md:block lg:hidden')}
      {desktop(collapsed ?? false, 'lg:block')}

      <Sheet open={mobileOpen} onOpenChange={onMobileOpenChange}>
        <SheetContent
          side="left"
          showCloseButton={false}
          className="w-64 p-0 sm:max-w-64"
        >
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarContent
            nav={nav}
            git={git}
            alerts={alerts}
            collapsed={false}
            onNavigate={() => onMobileOpenChange(false)}
            onOpenConflicts={onOpenConflicts}
            onOpenIssues={onOpenIssues}
          />
        </SheetContent>
      </Sheet>
    </>
  )
}

export default Sidebar
