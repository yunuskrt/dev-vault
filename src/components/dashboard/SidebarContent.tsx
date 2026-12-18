'use client'

import React, { useState } from 'react'
import { usePathname } from 'next/navigation'
import {
  Boxes,
  ChevronRight,
  FolderGit2,
  FolderPlus,
  PanelLeft,
  Plus,
  Settings,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useCollectionDialogs } from '@/hooks/useCollectionDialogs'
import { useNewItem } from '@/hooks/useNewItem'
import { useVaults } from '@/hooks/useVaults'
import { cn } from '@/lib/utils'
import { ITEM_TYPE_META } from '@/lib/item-types'
import { PRIMARY_NAV_ICONS } from '@/lib/nav-icons'
import AppLink from '@/components/dashboard/AppLink'
import SidebarRow from '@/components/dashboard/SidebarRow'
import SidebarSection from '@/components/dashboard/SidebarSection'
import GitSyncPanel from '@/components/dashboard/GitSyncPanel'
import VaultAlertRow from '@/components/dashboard/VaultAlertRow'
import type { GitPanelState, SidebarNav, VaultAlerts } from '@/types/dashboard'

type Props = {
  // From the server. An import here would put vault code in the browser
  nav: SidebarNav
  git: GitPanelState
  alerts: VaultAlerts
  collapsed: boolean
  onToggle?: () => void
  onNavigate?: () => void
  // The dialogs are in `DashboardShell`, as this is on the page twice
  onOpenConflicts: () => void
  onOpenIssues: () => void
}

const SidebarContent = ({
  nav,
  git,
  alerts,
  collapsed,
  onToggle,
  onNavigate,
  onOpenConflicts,
  onOpenIssues,
}: Props) => {
  const pathname = usePathname()
  const { openNewItem } = useNewItem()
  const { openNewCollection } = useCollectionDialogs()
  const { openName } = useVaults()
  const [typesOpen, setTypesOpen] = useState(true)
  const [collectionsOpen, setCollectionsOpen] = useState(true)

  return (
    <div className="flex h-full min-h-0 flex-col bg-sidebar">
      <div
        className={cn(
          'flex shrink-0 items-center gap-2 p-3',
          collapsed && 'flex-col gap-3',
        )}
      >
        <AppLink
          href="/"
          onClick={onNavigate}
          aria-label="DevVault home"
          className={cn(
            'flex min-w-0 items-center gap-2 rounded-lg transition-opacity hover:opacity-80 pointer-coarse:min-h-11',
            collapsed ? 'relative' : 'flex-1',
          )}
          spinnerClassName={collapsed ? 'absolute left-full size-3' : undefined}
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Boxes aria-hidden="true" className="size-4" />
          </span>
          {!collapsed && (
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="truncate text-sm font-semibold">DevVault</span>
              <span className="truncate text-xs text-muted-foreground">
                knowledge, versioned
              </span>
            </span>
          )}
        </AppLink>
        {onToggle && (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onToggle}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
          >
            <PanelLeft className="size-4" />
          </Button>
        )}
      </div>

      {!collapsed && openName && (
        <AppLink
          href="/settings#vaults"
          onClick={onNavigate}
          aria-label={`Vault: ${openName}. Your vaults, in Settings`}
          className="mx-3 mb-3 flex min-w-0 items-center gap-2 rounded-md border border-border px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground pointer-coarse:min-h-11"
        >
          <FolderGit2 aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="truncate">{openName}</span>
        </AppLink>
      )}

      <div className={cn('shrink-0 space-y-2 px-3 pb-3', collapsed && 'px-2')}>
        <Button
          className={cn('w-full', collapsed && 'px-0')}
          onClick={(event) => openNewItem({ opener: event.currentTarget })}
        >
          <Plus className="size-4" />
          {/* Hidden, not removed, so the button keeps its name */}
          <span className={collapsed ? 'sr-only' : undefined}>New Item</span>
        </Button>
        <Button
          variant="outline"
          className={cn(
            'w-full border-primary/20 bg-primary/5 text-primary-text hover:bg-primary/10 dark:border-primary/20 dark:bg-primary/5 dark:hover:bg-primary/10',
            collapsed && 'px-0',
          )}
          onClick={(event) =>
            openNewCollection({ opener: event.currentTarget })
          }
        >
          <FolderPlus className="size-4" />
          <span className={collapsed ? 'sr-only' : undefined}>
            New Collection
          </span>
        </Button>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <nav className={cn('space-y-4 px-3 pb-4', collapsed && 'px-2')}>
          <ul className="space-y-1">
            {nav.primary.map((entry) => {
              const Icon = PRIMARY_NAV_ICONS[entry.icon]
              return (
                <li key={entry.id}>
                  <SidebarRow
                    label={entry.label}
                    count={entry.count}
                    collapsed={collapsed}
                    href={entry.href}
                    active={entry.href ? pathname === entry.href : false}
                    icon={<Icon className="size-4 shrink-0" />}
                    onNavigate={onNavigate}
                  />
                </li>
              )
            })}
          </ul>

          <SidebarSection
            title="Types"
            collapsed={collapsed}
            open={typesOpen}
            onOpenChange={setTypesOpen}
          >
            <ul className="space-y-1">
              {nav.types.map((type) => {
                const { icon: Icon, color } = ITEM_TYPE_META[type.id]
                return (
                  <li key={type.id}>
                    <SidebarRow
                      label={type.label}
                      count={type.count}
                      collapsed={collapsed}
                      href={type.href}
                      active={pathname === type.href}
                      icon={<Icon className="size-4 shrink-0" />}
                      iconColor={color}
                      onNavigate={onNavigate}
                    />
                  </li>
                )
              })}
            </ul>
          </SidebarSection>

          <SidebarSection
            title="Collections"
            collapsed={collapsed}
            open={collectionsOpen}
            onOpenChange={setCollectionsOpen}
          >
            <ul className="space-y-1">
              {nav.collections.map((collection) => (
                <li key={collection.id}>
                  <SidebarRow
                    label={collection.name}
                    count={collection.count}
                    collapsed={collapsed}
                    href={collection.href}
                    active={pathname === collection.href}
                    dot
                    dotColor={collection.color}
                    onNavigate={onNavigate}
                  />
                </li>
              ))}
            </ul>
            {!collapsed && (
              <AppLink
                href="/collections"
                onClick={onNavigate}
                className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground pointer-coarse:min-h-11"
              >
                <span className="flex-1 truncate text-left">
                  View all collections
                </span>
                <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
              </AppLink>
            )}
          </SidebarSection>
        </nav>
      </ScrollArea>

      <div
        className={cn(
          'shrink-0 border-t border-sidebar-border/60 px-3 py-2',
          collapsed && 'px-2',
        )}
      >
        <SidebarRow
          label="Settings"
          collapsed={collapsed}
          href="/settings"
          active={pathname === '/settings'}
          icon={<Settings className="size-4 shrink-0" />}
          onNavigate={onNavigate}
        />
      </div>

      <VaultAlertRow
        alerts={alerts}
        collapsed={collapsed}
        onOpenConflicts={onOpenConflicts}
        onOpenIssues={onOpenIssues}
      />

      <GitSyncPanel
        git={git}
        collapsed={collapsed}
        onOpenConflicts={onOpenConflicts}
      />
    </div>
  )
}

export default SidebarContent
