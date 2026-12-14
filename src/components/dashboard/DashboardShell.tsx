'use client'

import React, { useRef, useState } from 'react'
import { Menu, Vault } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TooltipProvider } from '@/components/ui/tooltip'
import Sidebar from '@/components/dashboard/Sidebar'
import MainArea from '@/components/dashboard/MainArea'
import NewItemDialog from '@/components/dashboard/NewItemDialog'
import ConflictDialog from '@/components/vault/ConflictDialog'
import VaultIssuesDialog from '@/components/vault/VaultIssuesDialog'
// Loaded with every page, so its Back listener comes before Next.js's
import '@/hooks/useBackGuard'
import { useCommit } from '@/hooks/useCommit'
import { GitPanelContext } from '@/hooks/useGitPanel'
import { NewItemContext } from '@/hooks/useNewItem'
import { focusMain } from '@/lib/focus-main'
import type { FormItemType } from '@/types/item-form'
import type { GitPanelState, SidebarNav, VaultAlerts } from '@/types/dashboard'

type Props = {
  nav: SidebarNav
  git: GitPanelState
  alerts: VaultAlerts
  children: React.ReactNode
}

type NewItemState = {
  // A new key each time, so the form starts empty
  key: number
  type: FormItemType
  open: boolean
}

// The sidebar is on the page twice, so its dialogs live here, once
const DashboardShell = ({ nav, git, alerts, children }: Props) => {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [conflictsOpen, setConflictsOpen] = useState(false)
  const [issuesOpen, setIssuesOpen] = useState(false)
  const { isCommitting, commit } = useCommit()
  const [newItem, setNewItem] = useState<NewItemState>({
    key: 0,
    type: 'snippet',
    open: false,
  })
  const newItemOpener = useRef<HTMLElement | null>(null)
  const menuButton = useRef<HTMLButtonElement>(null)

  const openNewItem = ({
    opener,
    type = 'snippet',
  }: {
    opener: HTMLElement
    type?: FormItemType
  }) => {
    // Two dialogs at once would fight for the focus
    setMobileOpen(false)
    newItemOpener.current = opener
    setNewItem((current) =>
      current.open ? current : { key: current.key + 1, type, open: true },
    )
  }

  // On a phone the opener was in the closed sidebar, so the menu is next
  const returnNewItemFocus = () => {
    const target = [newItemOpener.current, menuButton.current].find(
      // No boxes when hidden or removed. `checkVisibility` needs Safari 17.4
      (element) => element !== null && element.getClientRects().length > 0,
    )

    if (target) target.focus({ preventScroll: true })
    else focusMain()
  }

  return (
    <GitPanelContext
      value={{
        git,
        canCommit: git.icon === 'uncommitted',
        isCommitting,
        commit,
      }}
    >
      <NewItemContext value={{ openNewItem }}>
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
                  ref={menuButton}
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
          <NewItemDialog
            key={newItem.key}
            initialType={newItem.type}
            open={newItem.open}
            onClose={() =>
              setNewItem((current) => ({ ...current, open: false }))
            }
            returnFocus={returnNewItemFocus}
          />
        </TooltipProvider>
      </NewItemContext>
    </GitPanelContext>
  )
}

export default DashboardShell
