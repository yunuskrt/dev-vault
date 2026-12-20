import React from 'react'

import { cn } from '@/lib/utils'

type Props = {
  children: React.ReactNode
}

const PROSE = cn(
  'flex flex-col gap-4 leading-7',
  '[&_h2]:mt-6 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:tracking-tight',
  '[&_h3]:mt-2 [&_h3]:font-semibold',
  '[&_li]:pl-1 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6',
  '[&_strong]:font-semibold',
  '[&_td]:border-t [&_td]:px-3 [&_td]:py-2 [&_td]:align-top [&_td]:[overflow-wrap:anywhere] [&_th]:px-3 [&_th]:py-2 [&_th]:font-medium',
  '[&_:not(pre)>code]:rounded [&_:not(pre)>code]:bg-muted [&_:not(pre)>code]:px-1.5 [&_:not(pre)>code]:py-0.5 [&_:not(pre)>code]:font-mono [&_:not(pre)>code]:text-[0.875em]',
)

const Prose = ({ children }: Props) => {
  return <div className={PROSE}>{children}</div>
}

export default Prose
