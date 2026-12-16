'use client'

import React, { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import {
  changeEditorSettings,
  resetEditorSettings,
  useEditorSettings,
} from '@/hooks/useEditorSettings'
import EditorPreview from '@/components/settings/editor-settings-section/EditorPreview'
import FontSizeSelect from '@/components/settings/editor-settings-section/FontSizeSelect'
import SettingRow from '@/components/settings/editor-settings-section/SettingRow'
import TabSizeToggle from '@/components/settings/editor-settings-section/TabSizeToggle'
import ThemeSelect from '@/components/settings/editor-settings-section/ThemeSelect'

type Props = {}

const EditorSettingsSection = ({}: Props) => {
  const { settings, isStored } = useEditorSettings()
  const [typedText, setTypedText] = useState<string | null>(null)

  const reset = () => {
    resetEditorSettings()
    setTypedText(null)
  }

  return (
    <section
      aria-labelledby="code-editor-heading"
      className="flex max-w-3xl flex-col gap-6"
    >
      <div>
        <h2 id="code-editor-heading" className="text-base font-semibold">
          Code editor
        </h2>
        <p className="text-sm text-muted-foreground">
          For code you edit and code you read. Kept in this browser, so your
          vault doesn&apos;t change.
        </p>
        <p role="status" className="text-sm text-warning-text">
          {!isStored &&
            'Your browser refuses to save these. They last until you close or reload this tab.'}
        </p>
      </div>

      <div className="divide-y divide-border rounded-lg border border-border">
        <SettingRow id="theme" label="Theme">
          <ThemeSelect
            id="theme"
            value={settings.theme}
            onChange={(theme) => changeEditorSettings({ theme })}
          />
        </SettingRow>
        <SettingRow id="font-size" label="Font size">
          <FontSizeSelect
            id="font-size"
            value={settings.fontSize}
            onChange={(fontSize) => changeEditorSettings({ fontSize })}
          />
        </SettingRow>
        <SettingRow
          id="tab-size"
          label="Tab size"
          hint="How wide a tab is, and the indentation of new code. Python and Go keep their own."
        >
          <TabSizeToggle
            id="tab-size"
            value={settings.tabSize}
            onChange={(tabSize) => changeEditorSettings({ tabSize })}
          />
        </SettingRow>
        <SettingRow
          id="wrap-lines"
          label="Wrap long lines"
          hint="Otherwise long lines scroll sideways."
        >
          <Switch
            id="wrap-lines"
            aria-describedby="wrap-lines-hint"
            checked={settings.wrapsLines}
            onCheckedChange={(wrapsLines) =>
              changeEditorSettings({ wrapsLines })
            }
          />
        </SettingRow>
      </div>

      <EditorPreview
        tabSize={settings.tabSize}
        typedText={typedText}
        onType={setTypedText}
      />

      <Button
        variant="outline"
        size="sm"
        className="self-start"
        onClick={reset}
      >
        <RotateCcw />
        Reset to defaults
      </Button>
    </section>
  )
}

export default EditorSettingsSection
