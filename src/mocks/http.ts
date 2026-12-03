export class MockHttpError extends Error {
  readonly code: string
  readonly status: number

  constructor(code: string, message: string, status = 400) {
    super(message)
    this.name = 'MockHttpError'
    this.code = code
    this.status = status
  }
}

export function fail(code: string, message: string, status = 400): never {
  throw new MockHttpError(code, message, status)
}

export function delay(ms = 120): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function readString(source: Record<string, unknown>, key: string): string | undefined {
  const value = source[key]
  return typeof value === 'string' ? value : undefined
}

export function readNumber(source: Record<string, unknown>, key: string): number | undefined {
  const value = source[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

export function requiredString(source: Record<string, unknown>, key: string, label: string): string {
  const value = readString(source, key)?.trim()
  if (!value) fail('INVALID_BODY', `${label}不能为空`)
  return value
}