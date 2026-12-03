export interface ChatJSONParams {
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[]
  temperature?: number
  timeoutMs?: number
}

export interface AIProvider {
  name: string
  chatJSON(params: ChatJSONParams): Promise<string>
}

export const AI_TIMEOUT_MS = 15_000

function extractContent(payload: unknown): string {
  if (typeof payload !== 'object' || payload === null) throw new Error('AI_INVALID_RESPONSE')
  const choices = (payload as { choices?: unknown }).choices
  if (!Array.isArray(choices) || choices.length === 0) throw new Error('AI_EMPTY_CHOICES')
  const first: unknown = choices[0]
  if (typeof first !== 'object' || first === null) throw new Error('AI_INVALID_RESPONSE')
  const message = (first as { message?: unknown }).message
  if (typeof message !== 'object' || message === null) throw new Error('AI_INVALID_RESPONSE')
  const content = (message as { content?: unknown }).content
  if (typeof content === 'string' && content.trim().length > 0) return content
  if (Array.isArray(content)) {
    const joined = content
      .map((part) => {
        if (typeof part === 'string') return part
        if (typeof part !== 'object' || part === null) return ''
        const text = (part as { text?: unknown }).text
        return typeof text === 'string' ? text : ''
      })
      .join('')
      .trim()
    if (joined.length > 0) return joined
  }
  throw new Error('AI_EMPTY_CONTENT')
}

function buildEndpoint(baseURL: string): string {
  const trimmed = baseURL.trim().replace(/\/+$/, '')
  if (trimmed.endsWith('/chat/completions')) return trimmed
  return `${trimmed}/chat/completions`
}

class OpenAICompatibleProvider implements AIProvider {
  constructor(
    readonly name: string,
    private readonly baseURL: string,
    private readonly apiKey: string,
    private readonly model: string,
    private readonly disableThinking = false,
    private readonly maxTokens = 4096,
  ) {}

  async chatJSON(params: ChatJSONParams): Promise<string> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), params.timeoutMs ?? AI_TIMEOUT_MS)
    try {
      const response = await fetch(buildEndpoint(this.baseURL), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages: params.messages,
          temperature: params.temperature ?? 0.3,
          response_format: { type: 'json_object' },
          max_tokens: this.maxTokens,
          stream: false,
          ...(this.disableThinking ? { enable_thinking: false } : {}),
        }),
        signal: controller.signal,
      })
      if (!response.ok) throw new Error(`AI_HTTP_${response.status}`)
      const payload: unknown = await response.json()
      return extractContent(payload)
    } finally {
      clearTimeout(timer)
    }
  }
}

class MockProvider implements AIProvider {
  readonly name = 'mock'

  async chatJSON(): Promise<string> {
    return JSON.stringify({ mock: true, note: 'DEMO_MODE 下不调用真实模型' })
  }
}

export function getProvider(): AIProvider {
  const providerName = (process.env.AI_PROVIDER ?? 'mock').toLowerCase()

  if (providerName === 'deepseek') {
    const apiKey = process.env.DEEPSEEK_API_KEY?.trim()
    if (!apiKey) throw new Error('MISSING_DEEPSEEK_API_KEY')
    return new OpenAICompatibleProvider(
      'deepseek',
      process.env.DEEPSEEK_BASE_URL?.trim() || 'https://api.deepseek.com',
      apiKey,
      process.env.DEEPSEEK_MODEL?.trim() || 'deepseek-flash',
      false,
      8192,
    )
  }


  if (providerName === 'qwen') {
    const apiKey = process.env.QWEN_API_KEY?.trim()
    if (!apiKey) throw new Error('MISSING_QWEN_API_KEY')
    return new OpenAICompatibleProvider(
      'qwen',
      process.env.QWEN_BASE_URL?.trim() || 'https://dashscope.aliyuncs.com/compatible-mode/v1',
      apiKey,
      process.env.QWEN_TEXT_MODEL?.trim() || 'qwen3.8-flash',
      true,
      8192,
    )
  }


  return new MockProvider()
}