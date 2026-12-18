'use client'

import React, { useEffect, useRef, useState } from 'react'
import { Boxes, Menu } from 'lucide-react'
import { readOpenVaultKey } from '@/actions/setup'
import { Button } from '@/components/ui/button'
import { TooltipProvider } from '@/components/ui/tooltip'
import Sidebar from '@/components/dashboard/Sidebar'
import RefreshOnReturn from '@/components/dashboard/dashboard-shell/RefreshOnReturn'
import SkipLink from '@/components/dashboard/dashboard-shell/SkipLink'
import TopBarSpinner from '@/components/dashboard/dashboard-shell/TopBarSpinner'
import MainArea from '@/components/dashboard/MainArea'
import NavigationProvider from '@/components/dashboard/NavigationProvider'
import NewItemDialog from '@/components/dashboard/NewItemDialog'
import CommandPalette from '@/components/dashboard/CommandPalette'
import CollectionDialog from '@/components/dashboard/CollectionDialog'
import DeleteCollectionDialog from '@/components/dashboard/DeleteCollectionDialog'
import ConflictDialog from '@/components/vault/ConflictDialog'
import VaultIssuesDialog from '@/components/vault/VaultIssuesDialog'
// Loaded with every page, so its Back listener comes before Next.js's
import '@/hooks/useBackGuard'
import { CollectionDialogsContext } from '@/hooks/useCollectionDialogs'
import { CollectionOptionsContext } from '@/hooks/useCollectionOptions'
import { HasAiKeyContext } from '@/hooks/useHasAiKey'
import { CommandPaletteContext } from '@/hooks/useCommandPalette'
import { useCommit } from '@/hooks/useCommit'
import { GitPanelContext } from '@/hooks/useGitPanel'
import { NewItemContext } from '@/hooks/useNewItem'
import { usePaletteDialog } from '@/hooks/usePaletteDialog'
import { useSync } from '@/hooks/useSync'
import { VaultsContext } from '@/hooks/useVaults'
import { collectionIdFromPath } from '@/lib/collection-href'
import type { PaletteActionId } from '@/lib/command-palette/entries'
import { focusMain } from '@/lib/focus-main'
import { showVault } from '@/lib/shown-vault'
import type { CollectionTarget } from '@/types/collection-form'
import type {
  CollectionOption,
  GitPanelState,
  SidebarNav,
  VaultAlerts,
} from '@/types/dashboard'
import type { OpenVaultInfo, ShownVault } from '@/types/setup'
import type { ItemTypeId } from '@/types/vault'

type Props = {
  nav: SidebarNav
  collections: CollectionOption[]
  git: GitPanelState
  alerts: VaultAlerts
  hasAiKey: boolean
  openVault: OpenVaultInfo
  vaults: ShownVault[]
  canSwitchVaults: boolean
  children: React.ReactNode
}

type NewItemState = {
  // A new key each time, so the form starts empty
  key: number
  type: ItemTypeId
  // Chosen already: the collection whose page it was opened on
  collectionIds: string[]
  open: boolean
}

type CollectionDialogState = {
  // A new key each time, so the form starts from the collection
  key: number
  // The name dialog for new and edit, or the delete dialog
  kind: 'form' | 'delete'
  // Null for a new collection
  collection: CollectionTarget | null
  open: boolean
}

// The sidebar is on the page twice, so its dialogs live here, once
const DashboardShell = ({
  nav,
  collections,
  git,
  alerts,
  hasAiKey,
  openVault,
  vaults,
  canSwitchVaults,
  children,
}: Props) => {
  const [collapsed, setCollapsed] = useState<boolean | null>(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [conflictsOpen, setConflictsOpen] = useState(false)
  const [issuesOpen, setIssuesOpen] = useState(false)
  const { isCommitting, commit } = useCommit()
  const { isSyncing, sync } = useSync()
  const [newItem, setNewItem] = useState<NewItemState>({
    key: 0,
    type: 'snippet',
    collectionIds: [],
    open: false,
  })
  const [collectionDialog, setCollectionDialog] =
    useState<CollectionDialogState>({
      key: 0,
      kind: 'form',
      collection: null,
      open: false,
    })
  const openerRef = useRef<HTMLElement | null>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  const { palette, openPalette, closePalette } = usePaletteDialog(openerRef)

  // Every action checks it first: the terminal can open another vault
  useEffect(() => {
    showVault({ key: openVault.key, readOpenKey: readOpenVaultKey })
    return () => showVault(null)
  }, [openVault.key])

  const openNewItem = ({
    opener,
    type = 'snippet',
  }: {
    opener: HTMLElement
    type?: ItemTypeId
  }) => {
    // Two dialogs at once would fight for the focus
    setMobileOpen(false)
    openerRef.current = opener
    // Read here, not with a hook, so a page change doesn't render the shell
    const pageId = collectionIdFromPath(window.location.pathname)
    const collectionIds =
      pageId !== null && collections.some(({ id }) => id === pageId)
        ? [pageId]
        : []
    setNewItem((current) =>
      current.open
        ? current
        : { key: current.key + 1, type, collectionIds, open: true },
    )
  }

  const openCollectionDialog = (
    kind: CollectionDialogState['kind'],
    opener: HTMLElement,
    collection: CollectionTarget | null,
  ) => {
    setMobileOpen(false)
    openerRef.current = opener
    setCollectionDialog((current) =>
      current.open
        ? current
        : { key: current.key + 1, kind, collection, open: true },
    )
  }

  const closeCollectionDialog = () =>
    setCollectionDialog((current) => ({ ...current, open: false }))

  // On a phone the opener was in the closed sidebar, so the menu is next
  const returnFocus = () => {
    const target = [openerRef.current, menuButton.current].find(
      // No boxes when hidden or removed. `checkVisibility` needs Safari 17.4
      (element) => element !== null && element.getClientRects().length > 0,
    )

    if (target) target.focus({ preventScroll: true })
    else focusMain()
  }

  const runAction = (id: PaletteActionId) => {
    // What had the focus before the palette gets it back from the form too
    const opener = openerRef.current ?? document.body

    switch (id) {
      case 'new-item':
        return openNewItem({ opener })
      case 'new-collection':
        return openCollectionDialog('form', opener, null)
      case 'commit':
        return commit()
      case 'sync':
        return sync()
    }
  }

  return (
    <VaultsContext
      value={{ openName: openVault.name, vaults, canSwitch: canSwitchVaults }}
    >
      <GitPanelContext
        value={{
          git,
          canCommit: git.icon === 'uncommitted',
          isCommitting,
          commit,
          isSyncing,
          sync,
        }}
      >
        <NewItemContext value={{ openNewItem }}>
          <CollectionOptionsContext value={collections}>
            <HasAiKeyContext value={hasAiKey}>
              <CollectionDialogsContext
                value={{
                  openNewCollection: ({ opener }) =>
                    openCollectionDialog('form', opener, null),
                  openEditCollection: ({ opener, collection }) =>
                    openCollectionDialog('form', opener, collection),
                  openDeleteCollection: ({ opener, collection }) =>
                    openCollectionDialog('delete', opener, collection),
                }}
              >
                <CommandPaletteContext value={{ openPalette }}>
                  <NavigationProvider>
                    <RefreshOnReturn>
                      <TooltipProvider>
                        <SkipLink />
                        <div className="flex h-dvh overflow-hidden">
                          <Sidebar
                            nav={nav}
                            git={git}
                            alerts={alerts}
                            collapsed={collapsed}
                            mobileOpen={mobileOpen}
                            onCollapsedChange={setCollapsed}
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
                                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                                  <Boxes
                                    aria-hidden="true"
                                    className="size-4"
                                  />
                                </span>
                                DevVault
                              </span>
                              <TopBarSpinner />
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
                          key={`new-item-${newItem.key}`}
                          initialType={newItem.type}
                          initialCollectionIds={newItem.collectionIds}
                          open={newItem.open}
                          onClose={() =>
                            setNewItem((current) => ({
                              ...current,
                              open: false,
                            }))
                          }
                          returnFocus={returnFocus}
                        />
                        {collectionDialog.kind === 'form' && (
                          <CollectionDialog
                            key={`collection-form-${collectionDialog.key}`}
                            collection={collectionDialog.collection}
                            open={collectionDialog.open}
                            onClose={closeCollectionDialog}
                            returnFocus={returnFocus}
                          />
                        )}
                        {collectionDialog.kind === 'delete' &&
                          collectionDialog.collection && (
                            <DeleteCollectionDialog
                              key={`collection-delete-${collectionDialog.key}`}
                              collection={collectionDialog.collection}
                              open={collectionDialog.open}
                              onClose={closeCollectionDialog}
                              returnFocus={returnFocus}
                            />
                          )}
                        <CommandPalette
                          key={`palette-${palette.key}`}
                          types={nav.types}
                          open={palette.open}
                          onAction={runAction}
                          onClose={closePalette}
                          returnFocus={returnFocus}
                        />
                      </TooltipProvider>
                    </RefreshOnReturn>
                  </NavigationProvider>
                </CommandPaletteContext>
              </CollectionDialogsContext>
            </HasAiKeyContext>
          </CollectionOptionsContext>
        </NewItemContext>
      </GitPanelContext>
    </VaultsContext>
  )
}

export default DashboardShell
