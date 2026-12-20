import React from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { MDXContent } from 'mdx/types'

import PrevNext from '@/components/docs/PrevNext'
import Prose from '@/components/docs/Prose'
import { DOCS_TOPICS, findTopic, topicHref } from '@/lib/docs'
import { pageMetadata } from '@/lib/metadata'

type Props = {
  params: Promise<{ topic: string }>
}

export const dynamicParams = false

export const generateStaticParams = () =>
  DOCS_TOPICS.map(({ slug }) => ({ topic: slug }))

export const generateMetadata = async ({
  params,
}: Props): Promise<Metadata> => {
  const topic = findTopic((await params).topic)
  if (!topic) return {}
  return pageMetadata({
    title: topic.title,
    description: topic.description,
    path: topicHref(topic.slug),
  })
}

const TopicPage = async ({ params }: Props) => {
  const topic = findTopic((await params).topic)
  if (!topic) notFound()
  const { default: Content }: { default: MDXContent } = await import(
    `@/content/docs/${topic.slug}.mdx`
  )

  return (
    <article className="flex max-w-3xl flex-col gap-8">
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">{topic.title}</h1>
        <p className="text-lg text-muted-foreground">{topic.description}</p>
      </header>
      <Prose>
        <Content />
      </Prose>
      <PrevNext slug={topic.slug} />
    </article>
  )
}

export default TopicPage
