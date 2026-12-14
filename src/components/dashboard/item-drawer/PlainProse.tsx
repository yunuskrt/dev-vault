import React from 'react'

type Props = {
  content: string
}

const PlainProse = ({ content }: Props) => {
  return (
    <p className="shrink-0 text-base wrap-anywhere whitespace-pre-wrap">
      {content}
    </p>
  )
}

export default PlainProse
