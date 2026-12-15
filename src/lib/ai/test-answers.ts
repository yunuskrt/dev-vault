// Fake answers from OpenAI, for the tests and scripts/fake-openai.ts only

type AnswerPart =
  { type: 'output_text'; text: string } | { type: 'refusal'; refusal: string }

type AnswerStatus = 'completed' | 'incomplete'

export const answerBody = (
  part: AnswerPart,
  status: AnswerStatus = 'completed',
) => ({
  id: 'resp_fake',
  object: 'response',
  created_at: 0,
  model: 'gpt-6-luna',
  status,
  output: [
    {
      type: 'message',
      id: 'msg_fake',
      role: 'assistant',
      status,
      content: [
        part.type === 'output_text' ? { ...part, annotations: [] } : part,
      ],
    },
  ],
})

const respond = (part: AnswerPart, status?: AnswerStatus): Response =>
  Response.json(answerBody(part, status), {
    headers: { 'x-request-id': 'req_ok' },
  })

export const modelAnswer = (text: string): Response =>
  respond({ type: 'output_text', text })

export const cutOffAnswer = (text: string): Response =>
  respond({ type: 'output_text', text }, 'incomplete')

export const refusalAnswer = (): Response =>
  respond({ type: 'refusal', refusal: 'No.' })

export const errorAnswer = (
  status: number,
  error: { message?: string; code?: string; type?: string },
): Response =>
  Response.json(
    { error: { message: 'Fake OpenAI error', ...error } },
    {
      status,
      // So the one retry doesn't wait
      headers: { 'x-request-id': 'req_bad', 'retry-after-ms': '0' },
    },
  )

// Stands in for `fetch`: never answers, and fails once it is cancelled
export const neverAnswers =
  (onSent?: (signal: AbortSignal | undefined) => void) =>
  (_url: string, init: RequestInit): Promise<Response> =>
    new Promise((_resolve, reject) => {
      const signal = init.signal ?? undefined
      signal?.addEventListener('abort', () =>
        reject(new DOMException('Aborted', 'AbortError')),
      )
      onSent?.(signal)
    })

const SITE = 'http://localhost:3000'

export type PostOptions = {
  origin?: string
  site?: string
  signal?: AbortSignal
}

export const OTHER_SITE: PostOptions = {
  origin: 'https://evil.example',
  site: 'cross-site',
}

// As DevVault's own page sends it, unless told otherwise
export const postRequest = (
  path: string,
  body?: unknown,
  options: PostOptions = {},
): Request =>
  new Request(`${SITE}${path}`, {
    method: 'POST',
    headers: {
      host: 'localhost:3000',
      origin: options.origin ?? SITE,
      'sec-fetch-site': options.site ?? 'same-origin',
      'content-type': 'application/json',
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
    signal: options.signal,
  })
