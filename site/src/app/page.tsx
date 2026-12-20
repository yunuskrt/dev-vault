import React from 'react'

import AiSection from '@/components/landing/AiSection'
import CommandsSection from '@/components/landing/CommandsSection'
import FeaturesSection from '@/components/landing/FeaturesSection'
import GetStarted from '@/components/landing/GetStarted'
import GitSection from '@/components/landing/GitSection'
import HashFocus from '@/components/landing/HashFocus'
import Hero from '@/components/landing/Hero'
import PrivacySection from '@/components/landing/PrivacySection'

type Props = {}

const HomePage = ({}: Props) => {
  return (
    <>
      <Hero />
      <AiSection />
      <GitSection />
      <CommandsSection />
      <FeaturesSection />
      <PrivacySection />
      <GetStarted />
      <HashFocus />
    </>
  )
}

export default HomePage
