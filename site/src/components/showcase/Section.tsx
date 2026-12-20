import React from 'react'

type Props = {
  id: string
  label: string
  heading: string
  lead: string
  children: React.ReactNode
}

const Section = ({ id, label, heading, lead, children }: Props) => {
  const headingId = `${id}-heading`

  return (
    <section
      id={id}
      aria-labelledby={headingId}
      tabIndex={-1}
      className="border-t outline-none"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-12 px-4 py-20 sm:px-6 sm:py-24">
        <header className="flex max-w-2xl flex-col gap-3">
          <p className="font-mono text-xs font-medium tracking-wider text-primary-text uppercase">
            {label}
          </p>
          <h2
            id={headingId}
            className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
          >
            {heading}
          </h2>
          <p className="text-lg text-muted-foreground">{lead}</p>
        </header>
        {children}
      </div>
    </section>
  )
}

export default Section
