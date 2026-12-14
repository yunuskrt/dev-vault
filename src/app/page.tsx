import React from 'react'
import MainHeader from '@/components/dashboard/MainHeader'
import StatCards from '@/components/dashboard/StatCards'
import RecentCollections from '@/components/dashboard/RecentCollections'
import DashboardItemSections from '@/components/dashboard/DashboardItemSections'
import {
  getDashboardStats,
  getPinnedItems,
  getRecentCollections,
  getRecentItems,
} from '@/lib/dashboard-data'

type Props = {}

// The vault can change at any time, so never render at build time
export const dynamic = 'force-dynamic'

const Home = async ({}: Props) => {
  return (
    <>
      <MainHeader
        title="Dashboard"
        subtitle="Your developer knowledge, versioned"
      />
      <div className="flex flex-col gap-8 p-6">
        <StatCards stats={await getDashboardStats()} />
        <RecentCollections collections={await getRecentCollections()} />
        <DashboardItemSections
          pinnedItems={await getPinnedItems()}
          recentItems={await getRecentItems()}
        />
      </div>
    </>
  )
}

export default Home
