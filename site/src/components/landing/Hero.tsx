import React from 'react'

import dashboard from '@/assets/screenshots/dashboard.png'
import CodeBlock from '@/components/code/CodeBlock'
import DocsAndGitHub from '@/components/showcase/DocsAndGitHub'
import Screenshot from '@/components/showcase/Screenshot'
import { INSTALL_COMMAND } from '@/lib/links'

type Props = {}

const Hero = ({}: Props) => {
  return (
    <div className="mx-auto flex max-w-6xl flex-col items-center gap-14 px-4 pt-16 pb-20 sm:px-6 sm:pt-24">
      <div className="flex max-w-3xl flex-col items-center gap-6 text-center">
        <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
          Your developer knowledge, versioned
        </h1>
        <p className="text-lg text-balance text-muted-foreground sm:text-xl">
          One searchable place for your snippets, prompts, notes, commands,
          links, files and images. They are Markdown files in a Git repository
          that you own.
        </p>
        <div className="w-full max-w-md text-left">
          <CodeBlock code={INSTALL_COMMAND} isShell />
        </div>
        <DocsAndGitHub isCentered />
      </div>
      <Screenshot
        image={dashboard}
        alt="The DevVault dashboard: item counts, recent collections and pinned items"
        isHero
      />
    </div>
  )
}

export default Hero
