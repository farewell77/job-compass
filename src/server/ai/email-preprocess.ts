export const MAX_EMAIL_TEXT_LENGTH = 5000

export interface EmailPreprocessResult {
  text: string
  truncated: boolean
  removedQuoted: boolean
}

const QUOTE_MARKERS: RegExp[] = [
  /^-{2,}\s*原始邮件\s*-{2,}\s*$/m,
  /^-{2,}\s*原始郵件\s*-{2,}\s*$/m,
  /^-{2,}\s*Original Message\s*-{2,}\s*$/im,
  /^-{2,}\s*Forwarded message\s*-{2,}\s*$/im,
  /^在.+(?:写道|寫道)[:：]\s*$/m,
  /^On .+ wrote:\s*$/im,
]

const SIGNATURE_HINTS = [
  '此邮件由',
  '本邮件由',
  '本邮件为系统自动发送',
  '此邮件为系统自动发送',
  '自动发送，请勿回复',
  'unsubscribe',
  '退订',
]

function findQuoteIndex(text: string): number {
  let earliest = -1
  QUOTE_MARKERS.forEach((pattern) => {
    const matched = pattern.exec(text)
    if (matched && matched.index > 0) {
      if (earliest === -1 || matched.index < earliest) earliest = matched.index
    }
  })
  return earliest
}

function stripTrailingSignature(text: string): string {
  const lines = text.split('\n')
  const startIndex = Math.floor(lines.length * 0.7)
  for (let index = startIndex; index < lines.length; index += 1) {
    const line = lines[index]?.toLowerCase() ?? ''
    if (SIGNATURE_HINTS.some((hint) => line.includes(hint.toLowerCase()))) {
      return lines.slice(0, index).join('\n').trim()
    }
  }
  return text
}

export function preprocessEmailText(raw: string): EmailPreprocessResult {
  let text = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim()
  let removedQuoted = false

  const quoteIndex = findQuoteIndex(text)
  if (quoteIndex >= 20) {
    text = text.slice(0, quoteIndex).trim()
    removedQuoted = true
  }

  const withoutSignature = stripTrailingSignature(text)
  if (withoutSignature.length >= 20) text = withoutSignature

  let truncated = false
  if (text.length > MAX_EMAIL_TEXT_LENGTH) {
    text = text.slice(0, MAX_EMAIL_TEXT_LENGTH).trim()
    truncated = true
  }

  return { text, truncated, removedQuoted }
}