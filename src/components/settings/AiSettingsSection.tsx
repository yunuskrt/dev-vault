import React from 'react'
import AiInfoRow from '@/components/settings/ai-settings-section/AiInfoRow'
import ConnectionTest from '@/components/settings/ai-settings-section/ConnectionTest'

type Props = {
  // Only whether a key is set: the key itself never leaves the server
  hasKey: boolean
  model: string
}

const AiSettingsSection = ({ hasKey, model }: Props) => {
  return (
    <section
      aria-labelledby="ai-heading"
      className="flex max-w-3xl flex-col gap-6"
    >
      <div>
        <h2 id="ai-heading" className="text-base font-semibold">
          AI
        </h2>
        <p className="text-sm text-muted-foreground">
          Optional, with your own OpenAI key. Everything else in DevVault works
          without it.
        </p>
      </div>

      <div className="divide-y divide-border rounded-lg border border-border">
        <AiInfoRow
          label="OpenAI key"
          hint={
            hasKey
              ? 'Read from OPENAI_API_KEY. A key set in the terminal wins over .env.local.'
              : "AI isn't set up. Add OPENAI_API_KEY to .env.local and restart DevVault."
          }
        >
          <span
            className={hasKey ? 'text-sm' : 'text-sm text-muted-foreground'}
          >
            {hasKey ? 'Key set' : 'Not set'}
          </span>
        </AiInfoRow>
        <AiInfoRow label="Model">
          <code className="font-mono text-sm">{model}</code>
        </AiInfoRow>
        <AiInfoRow
          label="What is sent"
          hint="An item's text goes to OpenAI only when you click an AI button. It is sent with store: false, so it isn't kept in your account's logs, but OpenAI may hold it for up to 30 days to check for abuse."
        />
        {hasKey && <ConnectionTest />}
      </div>
    </section>
  )
}

export default AiSettingsSection
