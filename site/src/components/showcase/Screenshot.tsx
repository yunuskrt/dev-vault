import React from 'react'
import Image, { type StaticImageData } from 'next/image'

import { cn } from '@/lib/utils'

type Crop = 'drawer' | 'sidebar-foot' | 'dialog' | 'palette' | 'vaults'

type Props = {
  image: StaticImageData
  alt: string
  caption?: string
  isHero?: boolean
  crop?: Crop
}

// Regions of the 1280×800 shot: width 1280/w, left -x/w, top -y/h
const CROPS: Record<Crop, string> = {
  drawer:
    'aspect-[512/800] [&_img]:left-[-150%] [&_img]:top-0 [&_img]:w-[250%]',
  'sidebar-foot':
    'aspect-[256/240] [&_img]:left-0 [&_img]:top-[-233.33%] [&_img]:w-[500%]',
  dialog:
    'aspect-[800/280] [&_img]:left-[-30%] [&_img]:top-[-92.86%] [&_img]:w-[160%]',
  palette:
    'aspect-[640/280] [&_img]:left-[-50%] [&_img]:top-[-21.43%] [&_img]:w-[200%]',
  vaults:
    'aspect-[800/240] [&_img]:left-[-32.5%] [&_img]:top-[-162.5%] [&_img]:w-[160%]',
}

const Screenshot = ({ image, alt, caption, isHero = false, crop }: Props) => {
  return (
    <figure className="flex min-w-0 flex-col gap-3">
      <div
        className={cn(
          'overflow-hidden rounded-xl border shadow-2xl shadow-black/40',
          crop && ['relative [&_img]:absolute [&_img]:max-w-none', CROPS[crop]],
        )}
      >
        <Image
          src={image}
          alt={alt}
          preload={isHero}
          fetchPriority={isHero ? 'high' : undefined}
          sizes={crop ? '1280px' : '(min-width: 1152px) 1152px, 100vw'}
          className="h-auto w-full"
        />
      </div>
      {caption && (
        <figcaption className="text-sm text-muted-foreground">
          {caption}
        </figcaption>
      )}
    </figure>
  )
}

export default Screenshot
