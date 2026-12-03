const DEFAULT_BASE_URL = 'https://dashscope.aliyuncs.com/compatible-mode/v1'
const DEFAULT_MODEL = 'qwen-vl-plus'
const DEFAULT_TIMEOUT_MS = 20_000

const EMAIL_SYSTEM_PROMPT = `你是招聘截图转写助手。请把图片中的招聘信息完整转写为纯文本：
1. 只输出图片中可见的文字，不要总结、不要解释、不要输出 Markdown 代码块。
2. 保留公司名、岗位名、面试/笔试时间、形式、地点、会议链接。
3. 不要编造图片中不存在的信息。
4. 如果图片中没有可读文字，输出空字符串。`

const RESUME_SYSTEM_PROMPT = `你是简历转写助手。请把图片中的简历内容完整转写为纯文本：
1. 只输出图片中可见的文字，不要总结、不要解释、不要输出 Markdown 代码块。
2. 保留板块标题（基本信息、教育背景、技能、项目经历、实习经历、荣誉奖项）。
3. 保留项目中的量化数据、技术栈、职责与成果。
4. 不要编造图片中不存在的信息。
5. 如果图片中没有可读文字，输出空字符串。`

export interface VisionResult {
  text: string
  fallback: boolean
  model: string
}

interface ChatCompletionResponse {
  model?: string
  choices?: Array<{ message?: { content?: unknown } }>
}

function readTimeoutMs(): number {
  const raw = Number(process.env.VISION_TIMEOUT_MS ?? DEFAULT_TIMEOUT_MS)
  if (!Number.isFinite(raw)) return DEFAULT_TIMEOUT_MS
  return Math.min(60_000, Math.max(1_000, Math.floor(raw)))
}

function isVisionEnabled(): boolean {
  return process.env.VISION_ENABLED === 'true'
}

async function requestVision(
  systemPrompt: string,
  userPrompt: string,
  imageBase64: string,
  mimeType: string,
): Promise<VisionResult> {
  if (!isVisionEnabled()) {
    return { text: '', fallback: true, model: '' }
  }

  const apiKey = process.env.QWEN_API_KEY?.trim()
  if (!apiKey) {
    return { text: '', fallback: true, model: '' }
  }

  const model = process.env.QWEN_VL_MODEL?.trim() || DEFAULT_MODEL
  const baseUrl = (process.env.QWEN_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(/\/+$/, '')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), readTimeoutMs())

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: [
              { type: 'text', text: userPrompt },
              {
                type: 'image_url',
                image_url: { url: `data:${mimeType};base64,${imageBase64}` },
              },
            ],
          },
        ],
        temperature: 0.1,
        max_tokens: 4096,
      }),
      signal: controller.signal,
    })

    if (!response.ok) {
      console.error('[ai] vision request failed', response.status)
      return { text: '', fallback: true, model }
    }

    const data = (await response.json()) as ChatCompletionResponse
    const content = data.choices?.[0]?.message?.content
    const text = typeof content === 'string' ? content.trim() : ''
    return { text, fallback: false, model: data.model || model }
  } catch (error) {
    console.error('[ai] vision request failed', error instanceof Error ? error.message : 'unknown')
    return { text: '', fallback: true, model }
  } finally {
    clearTimeout(timer)
  }
}

export async function transcribeImage(
  imageBase64: string,
  mimeType: string,
): Promise<VisionResult> {
  return requestVision(
    EMAIL_SYSTEM_PROMPT,
    '请转写这张招聘截图中的全部文字。',
    imageBase64,
    mimeType,
  )
}

export async function transcribeResumeImage(
  imageBase64: string,
  mimeType: string,
): Promise<VisionResult> {
  return requestVision(
    RESUME_SYSTEM_PROMPT,
    '请转写这份简历图片中的全部文字。',
    imageBase64,
    mimeType,
  )
}