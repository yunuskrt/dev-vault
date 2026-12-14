'use client'

import { useLayoutEffect } from 'react'

// Why: context/docs/code-notes.md § Address and scroll
export const useKeepScroll = (isActive: boolean): void => {
  // Not `useEffect`, or it would still hold the next page in place
  useLayoutEffect(() => {
    const main = document.querySelector('main')
    if (!isActive || !main) return

    const top = main.scrollTop
    const restore = () => {
      if (main.scrollTop !== top) main.scrollTop = top
    }

    main.addEventListener('scroll', restore)
    return () => main.removeEventListener('scroll', restore)
  }, [isActive])
}
