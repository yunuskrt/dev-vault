import React from 'react'
import type { LucideIcon } from 'lucide-react'

type Props = {
  icon: LucideIcon
  title: string
  children: React.ReactNode
}

const FeatureCard = ({ icon: Icon, title, children }: Props) => {
  return (
    <li className="flex flex-col gap-2 rounded-xl border bg-card p-5">
      <Icon aria-hidden="true" className="size-5 text-primary-text" />
      <h3 className="font-medium">{title}</h3>
      <p className="text-sm text-muted-foreground">{children}</p>
    </li>
  )
}

export default FeatureCard
