import type { Locator, Page } from '@playwright/test'
import { startFakeOpenAi } from '@scripts/fake-openai'

import { aiTest, expect, test } from './fixtures'
import { aiSection, holdSaves } from './support/ai'
import { drawer, main, openCard, openNewItem, visit } from './support/pages'

const SNIPPET = 'useDebounce hook'
const SNIPPET_FILE = 'snippets/use-debounce-hook.md'
const PROMPT = 'Code review assistant'
const PROMPT_FILE = 'prompts/code-review-assistant.md'

const SUMMARY =
  'A sample summary from the fake OpenAI server. It stands in for the model.'
const IMPROVED = 'Improved by the fake OpenAI server.'

const KEY_REFUSED =
  'OpenAI refused the key. Check OPENAI_API_KEY in ~/.devvault/.env; a key set in the terminal wins over the file.'
const NO_KEY =
  "AI isn't set up. Add OPENAI_API_KEY to ~/.devvault/.env and restart DevVault."

const openSnippet = async (page: Page): Promise<Locator> => {
  await visit(page, '/items/snippet')
  return aiSection(await openCard(page, SNIPPET))
}

const openPrompt = async (page: Page): Promise<Locator> => {
  await visit(page, '/items/prompt')
  return aiSection(await openCard(page, PROMPT))
}

aiTest.describe('a good answer', () => {
  aiTest('saves suggested tags', async ({ page, vault, openAi }) => {
    const ai = await openSnippet(page)
    await ai.getByRole('button', { name: 'Suggest tags' }).click()

    // Without the tags that it has already
    const chips = ai.getByRole('list', { name: 'Suggested tags' })
    await expect(chips.getByRole('listitem')).toHaveText([
      '#debounce',
      '#testing',
    ])
    await chips.getByRole('button', { name: 'Accept #debounce' }).click()
    await ai.getByRole('button', { name: 'Save tags (1)' }).click()

    await expect(page.getByText(`Saved "${SNIPPET}"`)).toBeVisible()
    await expect(chips).toBeHidden()
    expect(vault.read(SNIPPET_FILE).frontmatter.tags).toEqual([
      'react',
      'hooks',
      'typescript',
      'debounce',
    ])
    expect(openAi.requests).toHaveLength(1)
  })

  aiTest('saves a summary', async ({ page, vault }) => {
    const before = vault.read(SNIPPET_FILE)
    const ai = await openSnippet(page)
    await ai.getByRole('button', { name: 'Summarize' }).click()
    await expect(ai.getByText(SUMMARY)).toBeVisible()
    await ai.getByRole('button', { name: 'Use suggested' }).click()

    await expect(page.getByText(`Saved "${SNIPPET}"`)).toBeVisible()
    const after = vault.read(SNIPPET_FILE)
    expect(after.frontmatter.description).toBe(SUMMARY)
    expect(after.body).toBe(before.body)
  })

  aiTest('fills the New Item form', async ({ page, vault }) => {
    await visit(page, '/items/note')
    const dialog = await openNewItem(page, 'Note')
    await dialog.getByLabel('Title').fill('Redis eviction')
    await dialog.getByLabel('Tags', { exact: true }).fill('redis')

    await dialog.getByRole('button', { name: 'Summarize' }).click()
    await dialog.getByRole('button', { name: 'Use as description' }).click()
    await expect(dialog.getByLabel('Description')).toHaveValue(SUMMARY)

    await dialog.getByRole('button', { name: 'Suggest tags' }).click()
    await dialog.getByRole('button', { name: 'Accept #debounce' }).click()
    await expect(dialog.getByLabel('Tags', { exact: true })).toHaveValue(
      'redis, debounce',
    )

    // Only Save writes
    expect(vault.git('status', '--short')).toBe('')
    await dialog.getByRole('button', { name: 'Save' }).click()
    await expect(dialog).toBeHidden()
    expect(vault.read('notes/redis-eviction.md').frontmatter).toMatchObject({
      description: SUMMARY,
      tags: ['redis', 'debounce'],
    })
  })

  aiTest('explains, and answers a question', async ({ page, vault }) => {
    const requested: string[] = []
    page.on('request', (request) => requested.push(request.url()))
    const ai = await openSnippet(page)

    // Markdown, not its source, and a link in place of the remote image
    const expectAnswer = async (name: string) => {
      const answer = ai.getByRole('region', { name, exact: true })
      await expect(answer.getByText('sample answer')).toHaveJSProperty(
        'tagName',
        'STRONG',
      )
      await expect(
        answer.getByRole('link', { name: 'A remote image' }),
      ).toBeVisible()
      await expect(answer.locator('img')).toHaveCount(0)
    }

    await ai.getByRole('button', { name: 'Explain' }).click()
    await expectAnswer('Explanation')

    await ai.getByRole('button', { name: 'Ask AI' }).click()
    await ai.getByLabel('Question about this item').fill('When is it late?')
    await ai.getByRole('button', { name: 'Ask', exact: true }).click()
    await expectAnswer('When is it late?')

    expect(requested.filter((url) => url.includes('example.com'))).toEqual([])
    expect(vault.git('status', '--short')).toBe('')
  })

  aiTest('optimizes a prompt', async ({ page, vault }) => {
    const before = vault.read(PROMPT_FILE)
    const ai = await openPrompt(page)
    const optimize = ai.getByRole('button', { name: 'Optimize', exact: true })

    await optimize.click()
    await expect(ai.getByText(IMPROVED)).toBeVisible()
    await ai.getByRole('button', { name: 'Keep original' }).click()
    await expect(ai.getByText(IMPROVED)).toBeHidden()
    expect(vault.git('status', '--short')).toBe('')

    await optimize.click()
    await ai.getByRole('button', { name: 'Use this' }).click()
    await expect(page.getByText(`Saved "${PROMPT}"`)).toBeVisible()
    await expect(drawer(page, PROMPT).getByText(IMPROVED)).toBeVisible()
    expect(vault.read(PROMPT_FILE).body).toBe(`${before.body}\n\n${IMPROVED}`)
  })
})

aiTest.describe('a failure', () => {
  aiTest('can be tried again when OpenAI is down', async ({ page, openAi }) => {
    openAi.setAnswer('server-error')
    const ai = await openSnippet(page)
    await ai.getByRole('button', { name: 'Summarize' }).click()
    await expect(
      ai.getByText('OpenAI has a problem right now. Try again later.'),
    ).toBeVisible()
    // The one retry of the SDK
    expect(openAi.requests).toHaveLength(2)

    openAi.setAnswer('good')
    await ai.getByRole('button', { name: 'Try again' }).click()
    await expect(ai.getByText(SUMMARY)).toBeVisible()
  })

  aiTest('can be tried again when offline', async ({ page, openAi }) => {
    const ai = await openSnippet(page)
    await openAi.stop()
    await ai.getByRole('button', { name: 'Summarize' }).click()
    await expect(
      ai.getByText("OpenAI can't be reached. Check your connection."),
    ).toBeVisible()
    expect(openAi.requests).toHaveLength(0)

    const online = await startFakeOpenAi({ port: openAi.port })
    try {
      await ai.getByRole('button', { name: 'Try again' }).click()
      await expect(ai.getByText(SUMMARY)).toBeVisible()
    } finally {
      await online.stop()
    }
  })

  const FINAL = [
    { answer: 'key-refused', message: KEY_REFUSED },
    {
      answer: 'no-credit',
      message:
        "OpenAI has no credit left for this key, or a spending limit was reached. Trying again won't help.",
    },
  ] as const

  for (const { answer, message } of FINAL) {
    aiTest(`has no Try again: ${answer}`, async ({ page, openAi }) => {
      openAi.setAnswer(answer)
      const ai = await openSnippet(page)
      await ai.getByRole('button', { name: 'Summarize' }).click()

      await expect(ai.getByText(message)).toBeVisible()
      await expect(ai.getByRole('button', { name: 'Try again' })).toBeHidden()
    })
  }
})

aiTest('Cancel stops the request', async ({ page, openAi }) => {
  openAi.setAnswer('no-answer')
  const ai = await openSnippet(page)
  const summarize = ai.getByRole('button', { name: 'Summarize' })
  await summarize.click()
  await expect.poll(() => openAi.requests).toHaveLength(1)
  expect(openAi.requests[0].isClosedByCaller).toBe(false)

  await ai.getByRole('button', { name: 'Cancel' }).click()
  await expect.poll(() => openAi.requests[0].isClosedByCaller).toBe(true)
  await expect(ai.getByText('Summarizing…')).toBeHidden()

  openAi.setAnswer('good')
  await summarize.click()
  await expect(ai.getByText(SUMMARY)).toBeVisible()
  expect(openAi.requests).toHaveLength(2)
})

aiTest('tests the connection in Settings', async ({ page, openAi }) => {
  await visit(page, '/settings')
  const ai = aiSection(main(page))
  const status = ai.getByRole('status')
  const testButton = ai.getByRole('button', { name: 'Test connection' })

  await testButton.click()
  await expect(status).toHaveText(/^Connected: gpt-6-luna answered in /)

  openAi.setAnswer('key-refused')
  await testButton.click()
  await expect(status).toHaveText(KEY_REFUSED)
  expect(openAi.requests).toHaveLength(2)

  openAi.setAnswer('no-answer')
  await testButton.click()
  await expect.poll(() => openAi.requests).toHaveLength(3)
  expect(openAi.requests[2].isClosedByCaller).toBe(false)
  await ai.getByRole('button', { name: 'Cancel' }).click()
  await expect.poll(() => openAi.requests[2].isClosedByCaller).toBe(true)
  await expect(status).toHaveText('')
  await expect(testButton).toBeEnabled()
})

type Saving = {
  name: string
  list: string
  title: string
  file: string
  // Also in the list, and opened while the first one saves
  other: string
  otherFile: string
  startSave: (ai: Locator) => Promise<void>
  saved: { frontmatter?: Record<string, unknown>; body?: RegExp }
}

const SNIPPET_PAIR = {
  list: '/items/snippet',
  title: SNIPPET,
  file: SNIPPET_FILE,
  other: 'Compound component pattern',
  otherFile: 'snippets/compound-component-pattern.md',
}

const SAVES: Saving[] = [
  {
    ...SNIPPET_PAIR,
    name: 'tags',
    startSave: async (ai) => {
      await ai.getByRole('button', { name: 'Suggest tags' }).click()
      await ai.getByRole('button', { name: 'Accept #testing' }).click()
      await ai.getByRole('button', { name: 'Save tags (1)' }).click()
    },
    saved: {
      frontmatter: { tags: ['react', 'hooks', 'typescript', 'testing'] },
    },
  },
  {
    ...SNIPPET_PAIR,
    name: 'a summary',
    startSave: async (ai) => {
      await ai.getByRole('button', { name: 'Summarize' }).click()
      await ai.getByRole('button', { name: 'Use suggested' }).click()
    },
    saved: { frontmatter: { description: SUMMARY } },
  },
  {
    name: 'an optimized prompt',
    list: '/items/prompt',
    title: PROMPT,
    file: PROMPT_FILE,
    other: 'Commit message writer',
    otherFile: 'prompts/commit-message-writer.md',
    startSave: async (ai) => {
      await ai.getByRole('button', { name: 'Optimize', exact: true }).click()
      await ai.getByRole('button', { name: 'Use this' }).click()
    },
    saved: { body: /Improved by the fake OpenAI server\.$/ },
  },
]

for (const saving of SAVES) {
  const { name, list, title, file, other, otherFile, startSave } = saving

  aiTest.describe(`the drawer closes while ${name} saves`, () => {
    // Closes the drawer and opens the other item, with the save on its way
    const leaveWhileSaving = async (page: Page) => {
      const saves = await holdSaves(page)
      await visit(page, list)
      const opened = await openCard(page, title)
      await startSave(aiSection(opened))
      await saves.isHeld

      await page.keyboard.press('Escape')
      await expect(opened).toBeHidden()
      return { saves, opened: await openCard(page, other) }
    }

    const expectUntouched = async (opened: Locator) => {
      await expect(opened).toBeVisible()
      // One line for each of the five features, and nothing in any of them
      await expect(aiSection(opened).getByRole('status')).toHaveText(
        Array<string>(5).fill(''),
      )
    }

    aiTest('and the save succeeds', async ({ page, vault }) => {
      const otherBefore = vault.bytes(otherFile)
      const { saves, opened } = await leaveWhileSaving(page)
      expect(vault.git('status', '--short')).toBe('')

      saves.release()
      await expect(page.getByText(`Saved "${title}"`)).toBeVisible()
      await expectUntouched(opened)

      const { frontmatter, body } = vault.read(file)
      expect(frontmatter).toMatchObject(saving.saved.frontmatter ?? {})
      expect(body).toMatch(saving.saved.body ?? /./)
      expect(vault.bytes(otherFile).equals(otherBefore)).toBe(true)
    })

    aiTest('and the save fails', async ({ page, vault }) => {
      const otherBefore = vault.bytes(otherFile)
      const { saves, opened } = await leaveWhileSaving(page)
      vault.setBody(file, 'Edited by hand.')
      const edited = vault.bytes(file)

      saves.release()
      await expect(
        page.getByText(
          `Could not save "${title}". This item changed since you opened it`,
        ),
      ).toBeVisible()
      await expectUntouched(opened)

      expect(vault.bytes(file).equals(edited)).toBe(true)
      expect(vault.bytes(otherFile).equals(otherBefore)).toBe(true)
    })
  })
}

test('without a key, every AI button says so', async ({ page }) => {
  const aiRequests: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/api/ai/')) aiRequests.push(request.url())
  })

  const expectNoKey = async (part: Locator, names: string[]) => {
    const messages = part.getByText(NO_KEY)
    for (const [index, name] of names.entries()) {
      await part.getByRole('button', { name, exact: true }).click()
      await expect(messages).toHaveCount(index + 1)
    }
    await expect(part.getByRole('button', { name: 'Try again' })).toBeHidden()
  }

  const everyItem = ['Suggest tags', 'Summarize']
  await expectNoKey(await openSnippet(page), [
    ...everyItem,
    'Explain',
    'Ask AI',
  ])
  await expectNoKey(await openPrompt(page), [
    ...everyItem,
    'Optimize',
    'Ask AI',
  ])

  await visit(page, '/items/note')
  await expectNoKey(await openNewItem(page, 'Note'), everyItem)
  expect(aiRequests).toEqual([])
})
