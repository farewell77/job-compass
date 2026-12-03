export class EnvError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'EnvError'
  }
}

let validated = false

export function assertServerEnv(): void {
  if (validated) return

  const missing: string[] = []
  if (!process.env.DATABASE_URL?.trim()) missing.push('DATABASE_URL')
  if (!process.env.JWT_SECRET?.trim()) missing.push('JWT_SECRET')

  if (missing.length > 0) {
    throw new EnvError(
      `缺少必需环境变量：${missing.join('、')}。请复制 .env.example 为 .env 并补全后重启。`,
    )
  }

  const secret = process.env.JWT_SECRET ?? ''
  if (secret.length < 32) {
    throw new EnvError('JWT_SECRET 长度必须大于等于 32 位，请更换为随机字符串。')
  }

  validated = true
}

export function isMockAiMode(): boolean {
  return process.env.DEMO_MODE === 'true' || process.env.AI_PROVIDER === 'mock'
}