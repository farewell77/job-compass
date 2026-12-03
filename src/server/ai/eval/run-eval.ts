import { longestCommonSubstringLength, normalizeText, parseEmailText } from '../../../mocks/match'
import type { Application, ParseEmailResult } from '../../../types'
import { EVAL_APPLICATIONS, EVAL_EMAILS, EMAIL_TYPE_COVERAGE, type EvalEmail } from './dataset'

function writeLine(line: string): void {
  process.stdout.write(`${line}\n`)
}

const FIELD_LABELS = [
  'type',
  'companyName',
  'jobTitle',
  'round',
  'roundLabel',
  'scheduledAt',
  'format',
  'location',
] as const

type FieldName = (typeof FIELD_LABELS)[number]

interface FieldCheck {
  field: FieldName
  expected: string
  actual: string
  pass: boolean
}

interface EmailCheck {
  id: string
  subject: string
  checks: FieldCheck[]
  passed: boolean
  fallback: boolean
}

interface Summary {
  label: string
  model: string
  total: number
  exactCount: number
  fieldTotal: number
  fieldPassed: number
  fallbackCount: number
  rows: EmailCheck[]
}

function normalizeLoose(value: string | null): string {
  return value === null ? '' : normalizeText(value)
}

function sameCompany(expected: string | null, actual: string | null): boolean {
  if (expected === null || actual === null) return expected === actual
  const left = normalizeLoose(expected)
  const right = normalizeLoose(actual)
  if (left.length === 0 || right.length === 0) return false
  return left === right || left.includes(right) || right.includes(left)
}

function sameJobTitle(expected: string | null, actual: string | null): boolean {
  if (expected === null || actual === null) return expected === actual
  const left = normalizeLoose(expected)
  const right = normalizeLoose(actual)
  if (left.length === 0 || right.length === 0) return false
  return (
    left === right ||
    left.includes(right) ||
    right.includes(left) ||
    longestCommonSubstringLength(left, right) >= 4
  )
}

function sameLocation(expected: string | null, actual: string | null): boolean {
  if (expected === null || actual === null) return expected === actual
  const left = normalizeLoose(expected)
  const right = normalizeLoose(actual)
  if (left.length === 0 || right.length === 0) return false
  return left === right || left.includes(right) || right.includes(left)
}

function sameTime(expected: string | null, actual: string | null): boolean {
  if (expected === null || actual === null) return expected === actual
  const expectedTime = Date.parse(expected)
  const actualTime = Date.parse(actual)
  if (Number.isNaN(expectedTime) || Number.isNaN(actualTime)) return false
  return Math.abs(expectedTime - actualTime) < 60_000
}

function display(value: unknown): string {
  if (value === null || value === undefined) return 'null'
  return String(value)
}

function checkEmail(email: EvalEmail, actual: ParseEmailResult): EmailCheck {
  const checks: FieldCheck[] = [
    {
      field: 'type',
      expected: email.expected.type,
      actual: actual.type,
      pass: email.expected.type === actual.type,
    },
    {
      field: 'companyName',
      expected: display(email.expected.companyName),
      actual: display(actual.companyName),
      pass: sameCompany(email.expected.companyName, actual.companyName),
    },
    {
      field: 'jobTitle',
      expected: display(email.expected.jobTitle),
      actual: display(actual.jobTitle),
      pass: sameJobTitle(email.expected.jobTitle, actual.jobTitle),
    },
    {
      field: 'round',
      expected: display(email.expected.round),
      actual: display(actual.round),
      pass: email.expected.round === actual.round,
    },
    {
      field: 'roundLabel',
      expected: display(email.expected.roundLabel),
      actual: display(actual.roundLabel),
      pass: email.expected.roundLabel === actual.roundLabel,
    },
    {
      field: 'scheduledAt',
      expected: display(email.expected.scheduledAt),
      actual: display(actual.scheduledAt),
      pass: sameTime(email.expected.scheduledAt, actual.scheduledAt),
    },
    {
      field: 'format',
      expected: display(email.expected.format),
      actual: display(actual.format),
      pass: email.expected.format === actual.format,
    },
    {
      field: 'location',
      expected: display(email.expected.location),
      actual: display(actual.location),
      pass: sameLocation(email.expected.location, actual.location),
    },
  ]

  return {
    id: email.id,
    subject: email.subject,
    checks,
    passed: checks.every((item) => item.pass),
    fallback: false,
  }
}

function buildApplications(): Application[] {
  return EVAL_APPLICATIONS.map((item, index) => ({
    id: `eval-app-${index + 1}`,
    userId: 'eval-user',
    companyName: item.companyName,
    jobTitle: item.jobTitle,
    channel: '官网',
    jdText: item.jdText,
    salaryRange: null,
    location: null,
    status: '已投递',
    statusHistory: '[]',
    tags: '',
    note: null,
    appliedAt: null,
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
  }))
}

function summarize(label: string, model: string, rows: EmailCheck[]): Summary {
  const fieldTotal = rows.length * FIELD_LABELS.length
  const fieldPassed = rows.reduce(
    (sum, row) => sum + row.checks.filter((item) => item.pass).length,
    0,
  )
  return {
    label,
    model,
    total: rows.length,
    exactCount: rows.filter((row) => row.passed).length,
    fieldTotal,
    fieldPassed,
    fallbackCount: rows.filter((row) => row.fallback).length,
    rows,
  }
}

function printSummary(summary: Summary): void {
  writeLine('')
  writeLine(`=== ${summary.label}（model=${summary.model}） ===`)
  summary.rows.forEach((row) => {
    const passedFields = row.checks.filter((item) => item.pass).length
    const mark = row.passed ? 'PASS' : 'FAIL'
    const fallback = row.fallback ? ' [fallback]' : ''
    writeLine(`${row.id} ${mark} ${passedFields}/${FIELD_LABELS.length}${fallback} ${row.subject}`)
    row.checks
      .filter((item) => !item.pass)
      .forEach((item) => {
        writeLine(`    - ${item.field}: 期望 ${item.expected}，实际 ${item.actual}`)
      })
  })

  const exactRate = ((summary.exactCount / summary.total) * 100).toFixed(1)
  const fieldRate = ((summary.fieldPassed / summary.fieldTotal) * 100).toFixed(1)
  writeLine(
    `完全正确 ${summary.exactCount}/${summary.total}（${exactRate}%）｜字段准确率 ${summary.fieldPassed}/${summary.fieldTotal}（${fieldRate}%）`,
  )
  writeLine(`验收结论：${summary.exactCount >= 8 ? '通过（≥8/10）' : '未通过（<8/10）'}`)
}

function runRuleBaseline(): Summary {
  const applications = buildApplications()
  const rows = EVAL_EMAILS.map((email) => {
    const actual = parseEmailText(email.body, applications)
    return checkEmail(email, actual)
  })
  return summarize('规则基线（无模型，mocks/match）', 'rule', rows)
}

function hasRealModelConfig(): boolean {
  const provider = (process.env.AI_PROVIDER ?? 'mock').toLowerCase()
  if (provider === 'deepseek') return Boolean(process.env.DEEPSEEK_API_KEY?.trim())
  if (provider === 'qwen') return Boolean(process.env.QWEN_API_KEY?.trim())
  return false
}

async function runRealModel(): Promise<Summary | null> {
  if (process.env.DEMO_MODE === 'true' || !hasRealModelConfig()) {
    writeLine('')
    writeLine('真实模型评测跳过：当前 DEMO_MODE=true 或未配置模型 Key。')
    writeLine('配置 AI_PROVIDER 与对应 Key 且设置 DEMO_MODE=false 后重新执行 --real。')
    return null
  }

  const { callAI } = await import('../call-ai')
  const { buildParseEmailMessages } = await import('../prompts')
  const { parseEmailResultSchema } = await import('../../validators/ai')

  const applications = buildApplications()
  const rows: EmailCheck[] = []
  let modelName = 'unknown'

  for (const email of EVAL_EMAILS) {
    const rule = parseEmailText(email.body, applications)
    const result = await callAI<ParseEmailResult>({
      messages: buildParseEmailMessages(email.body),
      schema: parseEmailResultSchema,
      fallback: () => rule,
    })
    modelName = result.model
    const check = checkEmail(email, result.data)
    check.fallback = result.fallback
    rows.push(check)
  }

  return summarize('真实模型', modelName, rows)
}

async function runEval(): Promise<void> {
  writeLine(`AI 邮件解析评测集：${EVAL_EMAILS.length} 封，职位描述：${EVAL_APPLICATIONS.length} 个`)
  writeLine(`覆盖邮件类型：${EMAIL_TYPE_COVERAGE.join(' / ')}`)

  printSummary(runRuleBaseline())

  if (process.argv.includes('--real')) {
    const real = await runRealModel()
    if (real) printSummary(real)
  }
}

runEval().catch((reason: unknown) => {
  console.error('[ai-eval] 评测失败', reason instanceof Error ? reason.message : 'unknown')
  process.exitCode = 1
})