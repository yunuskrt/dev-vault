import React from 'react'
import MainHeader from '@/components/dashboard/MainHeader'
import StatCards from '@/components/dashboard/StatCards'
import RecentCollections from '@/components/dashboard/RecentCollections'
import DashboardItemSections from '@/components/dashboard/DashboardItemSections'
import {
  getDashboardStats,
  getLinkedItem,
  getPinnedItems,
  getRecentCollections,
  getRecentItems,
} from '@/lib/dashboard-data'
import type { ItemSearchParams } from '@/types/dashboard'

type Props = {
  searchParams: Promise<ItemSearchParams>
}

// The vault can change at any time, so never render at build time
export const dynamic = 'force-dynamic'

const Home = async ({ searchParams }: Props) => {
  return (
    <>
      <MainHeader
        hasItemDrawer
        title="Dashboard"
        subtitle="Your developer knowledge, versioned"
      />
      <div className="flex flex-col gap-8 p-6">
        <StatCards stats={await getDashboardStats()} />
        <RecentCollections collections={await getRecentCollections()} />
        <DashboardItemSections
          pinnedItems={await getPinnedItems()}
          recentItems={await getRecentItems()}
          linkedItem={await getLinkedItem(await searchParams)}
        />
      </div>
    </>
  )
}

export default Home
