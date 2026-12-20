'use client'

import React, { useEffect } from 'react'

type Props = {}

// Arriving at /#git from another page focuses that section
const HashFocus = ({}: Props) => {
  useEffect(() => {
    const id = window.location.hash.slice(1)
    if (id) document.getElementById(id)?.focus({ preventScroll: true })
  }, [])

  return <></>
}

export default HashFocus
