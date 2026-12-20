import React from 'react'
import { CloudOff, EyeOff, HardDrive, Laptop } from 'lucide-react'

import PointList from '@/components/showcase/PointList'
import Section from '@/components/showcase/Section'
import type { Point } from '@/types/point'

type Props = {}

// The README: Only on your computer
const POINTS: readonly Point[] = [
  {
    icon: Laptop,
    title: 'Runs on 127.0.0.1',
    text: 'The app answers only on your computer. No other computer or phone can open it.',
  },
  {
    icon: HardDrive,
    title: 'No account, no database',
    text: 'Your vault is a folder of files. There is nothing to sign up for.',
  },
  {
    icon: EyeOff,
    title: 'No usage data',
    text: 'DevVault sends nothing about how you use it.',
  },
  {
    icon: CloudOff,
    title: 'Online only when you ask',
    text: 'It reaches your Git host when you connect, clone or sync, and OpenAI when you use AI.',
  },
]

const PrivacySection = ({}: Props) => {
  return (
    <Section
      id="private"
      label="Private"
      heading="Only on your computer"
      lead="DevVault runs next to your vault and your Git login. There is no hosted version."
    >
      <PointList points={POINTS} />
    </Section>
  )
}

export default PrivacySection
