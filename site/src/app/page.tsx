import React from 'react'
import Link from 'next/link'

import CodeLine from '@/components/code/CodeLine'
import { Button } from '@/components/ui/button'
import { INSTALL_COMMAND } from '@/lib/links'

type Props = {}

const HomePage = ({}: Props) => {
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-start gap-6 px-4 py-16 sm:px-6 sm:py-24">
      <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
        DevVault
      </h1>
      <p className="text-lg text-muted-foreground">
        One searchable place for your snippets, prompts, notes, commands, links,
        files and images. They are Markdown files in a Git repository that you
        own.
      </p>
      <div className="w-full max-w-md">
        <CodeLine code={INSTALL_COMMAND} />
      </div>
      <Button asChild size="lg">
        <Link href="/docs/">Read the docs</Link>
      </Button>
    </div>
  )
}

export default HomePage
