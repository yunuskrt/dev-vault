import React from 'react'

type Props = {
  children: React.ReactNode
}

const MainArea = ({ children }: Props) => {
  return (
    // Not a Tab stop, but `focusMain` can focus it
    <main
      id="main-content"
      tabIndex={-1}
      className="flex-1 overflow-y-auto outline-none"
    >
      {children}
    </main>
  )
}

export default MainArea
