type UnknownRecord = Record<string, unknown>

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK !== 'false'

export class ApiClientError extends Error {
  readonly code: string
  readonly status: number

  constructor(code: string, message: string, status: number) {
    super(message)
    this.name = 'ApiClientError'
    this.code = code
    this.status = status
  }
}

type QueryValue = string | number | boolean | null | undefined

export interface RequestOptions {
  body?: unknown
  query?: Record<string, QueryValue>
}

function buildQueryString(query: Record<string, QueryValue> | undefined): string {
  if (!query) return ''
  const params = new URLSearchParams()
  Object.entries(query).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return
    params.set(key, String(value))
  })
  const text = params.toString()
  return text.length > 0 ? `?${text}` : ''
}

function toQueryMap(query: Record<string, QueryValue> | undefined): Record<string, string | undefined> {
  if (!query) return {}
  const result: Record<string, string | undefined> = {}
  Object.entries(query).forEach(([key, value]) => {
    if (value === undefined || value === null) return
    result[key] = String(value)
  })
  return result
}

function parseApiResponse<T>(payload: unknown, status: number): T {
  if (!isRecord(payload)) {
    throw new ApiClientError('INVALID_RESPONSE', '服务返回格式异常', status)
  }
  if (payload.ok === true) {
    return payload.data as T
  }
  const error = isRecord(payload.error) ? payload.error : {}
  const code = typeof error.code === 'string' ? error.code : 'INTERNAL_ERROR'
  const message = typeof error.message === 'string' ? error.message : '请求失败'
  throw new ApiClientError(code, message, status)
}

async function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  if (USE_MOCK) {
    const [{ handleMockRequest }, { MockHttpError }] = await Promise.all([
      import('@/mocks/handlers'),
      import('@/mocks/http'),
    ])
    try {
      const data = await handleMockRequest({
        method,
        path,
        query: toQueryMap(options.query),
        body: options.body,
      })
      return data as T
    } catch (error) {
      if (error instanceof MockHttpError) {
        throw new ApiClientError(error.code, error.message, error.status)
      }
      throw new ApiClientError('INTERNAL_ERROR', 'Mock 服务异常', 500)
    }
  }

  const url = `${path}${buildQueryString(options.query)}`
  const init: RequestInit = {
    method,
    credentials: 'include',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
  }
  if (options.body !== undefined) init.body = JSON.stringify(options.body)

  let response: Response
  try {
    response = await fetch(url, init)
  } catch {
    throw new ApiClientError('NETWORK_ERROR', '网络异常，请检查连接', 0)
  }

  let payload: unknown = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }
  return parseApiResponse<T>(payload, response.status)
}

export const api = {
  get: <T>(path: string, query?: Record<string, QueryValue>): Promise<T> => request<T>('GET', path, { query }),
  post: <T>(path: string, body?: unknown): Promise<T> => request<T>('POST', path, { body }),
  put: <T>(path: string, body?: unknown): Promise<T> => request<T>('PUT', path, { body }),
  patch: <T>(path: string, body?: unknown): Promise<T> => request<T>('PATCH', path, { body }),
  delete: <T>(path: string): Promise<T> => request<T>('DELETE', path),
}

export function isMockMode(): boolean {
  return USE_MOCK
}

export async function downloadExport(format: 'json' | 'csv'): Promise<void> {
  if (USE_MOCK) {
    const file = await api.get<{ filename: string; mime: string; content: string }>('/api/export', { format })
    const blob = new Blob([file.content], { type: file.mime })
    triggerDownload(blob, file.filename)
    return
  }

  const response = await fetch(`/api/export?format=${format}`, { credentials: 'include' })
  if (!response.ok) {
    throw new ApiClientError('EXPORT_FAILED', '导出失败，请稍后重试', response.status)
  }
  const blob = await response.blob()
  const disposition = response.headers.get('Content-Disposition') ?? ''
  const matched = /filename="?([^";]+)"?/.exec(disposition)
  triggerDownload(blob, matched?.[1] ?? `jobhunter-export.${format}`)
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}