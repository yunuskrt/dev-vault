import http from 'node:http'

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

const modelAnswer = (
  content: Record<string, unknown>,
  status: 'completed' | 'incomplete' = 'completed',
) => ({
  id: 'resp_fake',
  object: 'response',
  created_at: Math.floor(Date.now() / 1000),
  model: 'gpt-6-luna',
  status,
  output: [
    {
      type: 'message',
      id: 'msg_fake',
      role: 'assistant',
      status,
      content: [content],
    },
  ],
})

const outputText = (text: string) => ({
  type: 'output_text',
  text,
  annotations: [],
})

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
const GOOD_PLAIN_TEXT =
  'A sample summary from the fake OpenAI server. It stands in for the model.'

const goodReply = (format: string | undefined) => ({
  status: 200,
  body: modelAnswer(
    outputText(format ? (GOOD_TEXT[format] ?? '{}') : GOOD_PLAIN_TEXT),
  ),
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
    body: modelAnswer(outputText('{"ok":'), 'incomplete'),
  },
  refusal: {
    status: 200,
    body: modelAnswer({ type: 'refusal', refusal: 'I cannot help.' }),
  },
}

// The schema's name, or undefined for a plain text request
const formatOf = (chunks: Buffer[]): string | undefined => {
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
      text?: { format?: { name?: string } }
    }
    return body.text?.format?.name
  } catch {
    return undefined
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
      answer === 'good' ? goodReply(formatOf(chunks)) : REPLIES[answer]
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
