import React from 'react'
import InfoRow from '@/components/settings/InfoRow'
import ConnectionTest from '@/components/settings/ai-settings-section/ConnectionTest'
import { AI_NO_KEY_MESSAGE, SETTINGS_ENV_FILE } from '@/lib/messages'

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
        <InfoRow
          label="OpenAI key"
          hint={
            hasKey
              ? `Read from OPENAI_API_KEY. A key set in the terminal wins over ${SETTINGS_ENV_FILE}.`
              : AI_NO_KEY_MESSAGE
          }
        >
          <span
            className={hasKey ? 'text-sm' : 'text-sm text-muted-foreground'}
          >
            {hasKey ? 'Key set' : 'Not set'}
          </span>
        </InfoRow>
        <InfoRow label="Model">
          <code className="font-mono text-sm">{model}</code>
        </InfoRow>
        <InfoRow
          label="What is sent"
          hint="An item's text goes to OpenAI only when you click an AI button. It is sent with store: false, so it isn't kept in your account's logs, but OpenAI may hold it for up to 30 days to check for abuse."
        />
        {hasKey && <ConnectionTest />}
      </div>
    </section>
  )
}

export default AiSettingsSection
