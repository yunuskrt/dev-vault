import http from 'node:http'

import { answerBody } from '@/lib/ai/test-answers'

// For checks; reads no key. Options: --answer=<one of ANSWERS> --port=

const ANSWERS = [
  'good',
  'key-refused',
  'no-credit',
  'rate-limited',
  'cut-off',
  'refusal',
  'no-answer',
] as const

type Answer = (typeof ANSWERS)[number]

const isAnswer = (value: string | undefined): value is Answer =>
  (ANSWERS as readonly string[]).includes(value ?? '')

const option = (name: string): string | undefined =>
  process.argv
    .find((arg) => arg.startsWith(`--${name}=`))
    ?.slice(name.length + 3)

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
  Exclude<Answer, 'no-answer' | 'good'>,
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

const log = (message: string) =>
  console.log(`[fake-openai] ${new Date().toISOString()} ${message}`)

const startAnswer = option('answer') ?? 'good'
if (!isAnswer(startAnswer)) {
  console.error(`Unknown --answer. Use one of: ${ANSWERS.join(', ')}`)
  process.exit(1)
}

let requestCount = 0

const server = http.createServer((request, response) => {
  if (request.method !== 'POST' || request.url !== '/v1/responses') {
    response.writeHead(404).end()
    return
  }

  const header = request.headers['x-fake-answer']
  const answer = isAnswer(String(header)) ? (header as Answer) : startAnswer
  const startedAt = Date.now()
  const number = ++requestCount
  log(`#${number} ${answer}`)

  // Proves whether Cancel in the browser reaches this far
  response.on('close', () => {
    if (!response.writableEnded) {
      log(`#${number} closed by the caller after ${Date.now() - startedAt} ms`)
    }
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
})

const port = Number(option('port') ?? 4010)
server.listen(port, '127.0.0.1', () => {
  log(`listening on http://127.0.0.1:${port}/v1, answering "${startAnswer}"`)
})
