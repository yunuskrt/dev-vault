import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'
import DashboardShell from '@/components/dashboard/DashboardShell'
import VaultSetup from '@/components/vault/VaultSetup'
import { Toaster } from '@/components/ui/sonner'
import { readApiKey } from '@/lib/ai/config'
import { VaultError } from '@/lib/errors'
import {
  getCollectionNav,
  getCollectionOptions,
  getPrimaryNav,
  getTypeNav,
} from '@/lib/dashboard-nav'
import { loadGitStatus } from '@/lib/git'
import { toGitPanelState } from '@/lib/git-panel'
import { loadVaultAlerts } from '@/lib/vault-alerts'
import type {
  CollectionOption,
  GitPanelState,
  SidebarNav,
  VaultAlerts,
} from '@/types/dashboard'

const geistSans = Geist({
  variable: '--font-sans',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  title: 'DevVault',
  description: 'Your developer knowledge, versioned.',
}

// The vault can change at any time, so never render at build time
export const dynamic = 'force-dynamic'

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  // The sidebar is a client component and can't read the vault
  let nav: SidebarNav
  let git: GitPanelState
  let alerts: VaultAlerts
  let collections: CollectionOption[]

  try {
    nav = {
      primary: await getPrimaryNav(),
      types: await getTypeNav(),
      collections: await getCollectionNav(),
    }
    collections = await getCollectionOptions()
    // Never throws for a Git error, so the items show without Git too
    git = toGitPanelState(await loadGitStatus())
    alerts = await loadVaultAlerts()
  } catch (error) {
    // Returned here, so no page below tries to read the missing vault
    if (error instanceof VaultError) {
      return (
        <html
          lang="en"
          className={`dark ${geistSans.variable} ${geistMono.variable} h-full antialiased`}
        >
          <body className="min-h-full">
            <VaultSetup message={error.message} />
          </body>
        </html>
      )
    }

    throw error
  }

  return (
    <html
      lang="en"
      className={`dark ${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <DashboardShell
          nav={nav}
          collections={collections}
          git={git}
          alerts={alerts}
          hasAiKey={readApiKey() !== null}
        >
          {children}
        </DashboardShell>
        <Toaster />
      </body>
    </html>
  )
}
