'use client'

import React, { useState } from 'react'
import { Menu, Vault } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TooltipProvider } from '@/components/ui/tooltip'
import Sidebar from '@/components/dashboard/Sidebar'
import MainArea from '@/components/dashboard/MainArea'
import ConflictDialog from '@/components/vault/ConflictDialog'
import VaultIssuesDialog from '@/components/vault/VaultIssuesDialog'
import { useCommit } from '@/hooks/useCommit'
import { GitPanelContext } from '@/hooks/useGitPanel'
import type { GitPanelState, SidebarNav, VaultAlerts } from '@/types/dashboard'

type Props = {
  nav: SidebarNav
  git: GitPanelState
  alerts: VaultAlerts
  children: React.ReactNode
}

// The sidebar is on the page twice, so its dialogs live here, once
const DashboardShell = ({ nav, git, alerts, children }: Props) => {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [conflictsOpen, setConflictsOpen] = useState(false)
  const [issuesOpen, setIssuesOpen] = useState(false)
  const { isCommitting, commit } = useCommit()

  return (
    <GitPanelContext
      value={{
        git,
        canCommit: git.icon === 'uncommitted',
        isCommitting,
        commit,
      }}
    >
      <TooltipProvider>
        <div className="flex h-dvh overflow-hidden">
          <Sidebar
            nav={nav}
            git={git}
            alerts={alerts}
            collapsed={collapsed}
            mobileOpen={mobileOpen}
            onToggle={() => setCollapsed((value) => !value)}
            onMobileOpenChange={setMobileOpen}
            onOpenConflicts={() => {
              // The drawer is a dialog too, and two at once would fight for the focus
              setMobileOpen(false)
              setConflictsOpen(true)
            }}
            onOpenIssues={() => {
              setMobileOpen(false)
              setIssuesOpen(true)
            }}
          />

          <div className="flex min-w-0 flex-1 flex-col">
            <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-sidebar px-3 md:hidden">
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation"
              >
                <Menu className="size-4" />
              </Button>
              <span className="flex items-center gap-2 text-sm font-semibold">
                <Vault className="size-4 text-primary" />
                DevVault
              </span>
            </header>

            <MainArea>{children}</MainArea>
          </div>
        </div>

        <ConflictDialog
          alerts={alerts}
          open={conflictsOpen}
          onOpenChange={setConflictsOpen}
        />
        <VaultIssuesDialog
          issues={alerts.issues}
          open={issuesOpen}
          onOpenChange={setIssuesOpen}
        />
      </TooltipProvider>
    </GitPanelContext>
  )
}

export default DashboardShell
