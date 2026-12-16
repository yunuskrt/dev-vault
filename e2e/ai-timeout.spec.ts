import { aiTest, expect } from './fixtures'
import { aiSection } from './support/ai'
import { openCard, visit } from './support/pages'

// Twice the app's limit of 60 seconds, as the SDK tries once more
const BOTH_TRIES_MS = 130_000

aiTest.skip(({ isSlowRun }) => !isSlowRun, 'Run npm run test:e2e:slow')

aiTest('can be tried again after a timeout', async ({ page, openAi }) => {
  aiTest.setTimeout(BOTH_TRIES_MS + 30_000)
  openAi.setAnswer('no-answer')
  await visit(page, '/items/snippet')
  const ai = aiSection(await openCard(page, 'useDebounce hook'))

  await ai.getByRole('button', { name: 'Summarize' }).click()
  await expect(
    ai.getByText('OpenAI took too long to answer. Try again.'),
  ).toBeVisible({ timeout: BOTH_TRIES_MS })
  expect(openAi.requests).toEqual([
    { answer: 'no-answer', isClosedByCaller: true },
    { answer: 'no-answer', isClosedByCaller: true },
  ])

  openAi.setAnswer('good')
  await ai.getByRole('button', { name: 'Try again' }).click()
  await expect(ai.getByText('A sample summary from the fake')).toBeVisible()
})
