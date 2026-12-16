import http from 'node:http'
import type { AddressInfo } from 'node:net'

import { answerBody } from '@/lib/ai/test-answers'

// For checks and e2e/; reads no key. Options: --answer=<ANSWERS> --port=

const ANSWERS = [
  'good',
  'key-refused',
  'no-credit',
  'rate-limited',
  'server-error',
  'cut-off',
  'refusal',
  'no-answer',
] as const

export type FakeAnswer = (typeof ANSWERS)[number]

const isAnswer = (value: string | undefined): value is FakeAnswer =>
  (ANSWERS as readonly string[]).includes(value ?? '')

const apiError = (code: string, type: string) => ({
  error: { message: 'Fake OpenAI error', code, type },
})

// A good answer fits what was asked; `#React` shows the tag cleaning
const GOOD_TEXT: Record<string, string> = {
  item_tags: JSON.stringify({
    tags: ['#React', 'typescript', 'hooks', 'react', 'debounce', 'testing'],
  }),
  connection_check: '{"ok":true}',
}
const GOOD_SUMMARY =
  'A sample summary from the fake OpenAI server. It stands in for the model.'

const GOOD_MARKDOWN = `This is a **sample answer** from the fake OpenAI server.

- It has a list
- With \`inline code\` in it

\`\`\`ts
const answer: number = 42
\`\`\`

Read [the example page](https://example.com/docs), or see the image:

![A remote image](https://example.com/image.png)`

type SentRequest = {
  instructions?: string
  input?: string
  text?: { format?: { name?: string } }
}

// The prompt it was sent, with one line more so the change shows
const improvedPrompt = (input = ''): string => {
  const prompt = /Content:\n([\s\S]*)\n<\/item>$/.exec(input)?.[1] ?? ''
  return `${prompt}\n\nImproved by the fake OpenAI server.`
}

// Each feature is known by the first line of its instructions
const goodText = ({ instructions = '', input, text }: SentRequest): string => {
  const format = text?.format?.name
  if (format) return GOOD_TEXT[format] ?? '{}'
  if (instructions.includes('You improve one prompt')) {
    return improvedPrompt(input)
  }
  const isLongAnswer =
    instructions.includes('You explain one') ||
    instructions.includes('You answer one question')
  return isLongAnswer ? GOOD_MARKDOWN : GOOD_SUMMARY
}

const goodReply = (sent: SentRequest) => ({
  status: 200,
  body: answerBody({ type: 'output_text', text: goodText(sent) }),
})

const REPLIES: Record<
  Exclude<FakeAnswer, 'no-answer' | 'good'>,
  { status: number; body: unknown }
> = {
  'key-refused': {
    status: 401,
    body: apiError('invalid_api_key', 'invalid_request_error'),
  },
  'no-credit': {
    status: 429,
    body: apiError('credit_balance_exhausted', 'insufficient_quota'),
  },
  'rate-limited': {
    status: 429,
    body: apiError('rate_limit_exceeded', 'requests'),
  },
  'server-error': {
    status: 500,
    body: apiError('server_error', 'server_error'),
  },
  'cut-off': {
    status: 200,
    body: answerBody({ type: 'output_text', text: '{"ok":' }, 'incomplete'),
  },
  refusal: {
    status: 200,
    body: answerBody({ type: 'refusal', refusal: 'I cannot help.' }),
  },
}

const sentRequest = (chunks: Buffer[]): SentRequest => {
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as SentRequest
  } catch {
    return {}
  }
}

export type FakeRequest = {
  answer: FakeAnswer
  // The caller gave up before it had an answer, as Cancel does
  isClosedByCaller: boolean
}

export type FakeOpenAi = {
  port: number
  // For OPENAI_BASE_URL
  url: string
  // Every request so far, oldest first
  requests: FakeRequest[]
  // From the next request on
  setAnswer: (answer: FakeAnswer) => void
  stop: () => Promise<void>
}

type StartOptions = {
  answer?: FakeAnswer
  // Any free port when left out
  port?: number
  log?: (message: string) => void
}

const handleRequests =
  (
    requests: FakeRequest[],
    nextAnswer: () => FakeAnswer,
    log: (message: string) => void,
  ): http.RequestListener =>
  (request, response) => {
    if (request.method !== 'POST' || request.url !== '/v1/responses') {
      response.writeHead(404).end()
      return
    }

    const header = String(request.headers['x-fake-answer'])
    const answer = isAnswer(header) ? header : nextAnswer()
    const startedAt = Date.now()
    const entry: FakeRequest = { answer, isClosedByCaller: false }
    const number = requests.push(entry)
    log(`#${number} ${answer}`)

    // Proves whether Cancel in the browser reaches this far
    response.on('close', () => {
      if (response.writableEnded) return
      entry.isClosedByCaller = true
      log(`#${number} closed by the caller after ${Date.now() - startedAt} ms`)
    })

    const chunks: Buffer[] = []
    request.on('data', (chunk: Buffer) => chunks.push(chunk))
    request.on('end', () => {
      if (answer === 'no-answer') return

      const reply =
        answer === 'good' ? goodReply(sentRequest(chunks)) : REPLIES[answer]
      response.writeHead(reply.status, {
        'Content-Type': 'application/json',
        'x-request-id': `req_fake_${number}`,
      })
      response.end(JSON.stringify(reply.body))
    })
  }

export const startFakeOpenAi = async ({
  answer = 'good',
  port = 0,
  log = () => {},
}: StartOptions = {}): Promise<FakeOpenAi> => {
  const requests: FakeRequest[] = []
  let current = answer
  const server = http.createServer(handleRequests(requests, () => current, log))

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', resolve)
  })
  const address = server.address() as AddressInfo

  return {
    port: address.port,
    url: `http://127.0.0.1:${address.port}/v1`,
    requests,
    setAnswer: (next) => {
      current = next
    },
    stop: () =>
      new Promise((resolve) => {
        server.close(() => resolve())
        server.closeAllConnections()
      }),
  }
}

const option = (name: string): string | undefined =>
  process.argv
    .find((arg) => arg.startsWith(`--${name}=`))
    ?.slice(name.length + 3)

const main = async () => {
  const log = (message: string) =>
    console.log(`[fake-openai] ${new Date().toISOString()} ${message}`)

  const answer = option('answer') ?? 'good'
  if (!isAnswer(answer)) {
    console.error(`Unknown --answer. Use one of: ${ANSWERS.join(', ')}`)
    process.exitCode = 1
    return
  }

  const port = Number(option('port') ?? 4010)
  const { url } = await startFakeOpenAi({ answer, port, log })
  log(`listening on ${url}, answering "${answer}"`)
}

// Not when a test imports this file
if (process.argv[1]?.endsWith('fake-openai.ts')) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  })
}
