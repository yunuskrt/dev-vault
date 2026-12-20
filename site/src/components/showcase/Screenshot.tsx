import React from 'react'
import Image, { type StaticImageData } from 'next/image'

type Props = {
  image: StaticImageData
  alt: string
  caption?: string
  isHero?: boolean
}

const Screenshot = ({ image, alt, caption, isHero = false }: Props) => {
  return (
    <figure className="flex flex-col gap-3">
      <Image
        src={image}
        alt={alt}
        preload={isHero}
        fetchPriority={isHero ? 'high' : undefined}
        sizes="(min-width: 1152px) 1152px, 100vw"
        className="h-auto w-full rounded-xl border shadow-2xl shadow-black/40"
      />
      {caption && (
        <figcaption className="text-sm text-muted-foreground">
          {caption}
        </figcaption>
      )}
    </figure>
  )
}

export default Screenshot
