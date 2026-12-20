import React from 'react'
import type { StaticImageData } from 'next/image'

import Screenshot from '@/components/showcase/Screenshot'

type Props = {
  title: string
  image: StaticImageData
  alt: string
  children: React.ReactNode
}

const AiFeature = ({ title, image, alt, children }: Props) => {
  return (
    <li className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <h4 className="font-medium">{title}</h4>
        <p className="text-sm text-muted-foreground">{children}</p>
      </div>
      <Screenshot image={image} alt={alt} crop="drawer" />
    </li>
  )
}

export default AiFeature
