import dayjs from 'dayjs'
import type { Application, EmailType, MatchCandidate, ParseEmailResult } from '@/types'

const COMPANY_SUFFIXES = [
  '有限责任公司',
  '股份有限公司',
  '有限公司',
  '集团',
  '股份',
  '科技',
  '网络',
  '信息技术',
  '中国',
] as const

const KNOWN_COMPANIES = [
  '腾讯',
  '字节跳动',
  '阿里巴巴',
  '美团',
  '华为',
  '小米',
  '滴滴',
  '京东',
  '网易',
  '百度',
  '快手',
  '拼多多',
  '蔚来',
  '大疆',
  'OPPO',
  'vivo',
  '中兴通讯',
  '携程',
  '小红书',
  '商汤科技',
  '科大讯飞',
  '海康威视',
  '比亚迪',
  'Shein',
]

const REJECT_WORDS = ['很遗憾', '遗憾', '未能通过', '不合适', '不匹配', '暂不考虑', '感谢您的关注']
const OFFER_WORDS = ['录用', 'offer', '意向书', '恭喜您通过', '欢迎加入']
const WRITTEN_WORDS = ['笔试', '测评', '在线考试', '机考']
const INTERVIEW_PATTERN = /面试|面谈|视频面|现场面|复试|(?:一|二|三|初|终)\s*面(?!向)|HR\s*面/i

export function normalizeText(value: string): string {
  const halfWidth = value.replace(/[\uff01-\uff5e]/g, (char) =>
    String.fromCharCode(char.charCodeAt(0) - 0xfee0),
  )
  let result = halfWidth.replace(/\s+/g, '').toLowerCase()
  COMPANY_SUFFIXES.forEach((suffix) => {
    result = result.split(suffix.toLowerCase()).join('')
  })
  return result
}

export function longestCommonSubstringLength(a: string, b: string): number {
  if (!a || !b) return 0
  const rows = a.length + 1
  const cols = b.length + 1
  const table: number[][] = Array.from({ length: rows }, () => new Array<number>(cols).fill(0))
  let best = 0
  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      if (a[i - 1] === b[j - 1]) {
        const prev = table[i - 1]?.[j - 1] ?? 0
        const current = prev + 1
        const row = table[i]
        if (row) row[j] = current
        if (current > best) best = current
      }
    }
  }
  return best
}

export function matchCandidates(
  companyName: string | null,
  jobTitle: string | null,
  applications: Application[],
): MatchCandidate[] {
  const company = companyName ? normalizeText(companyName) : ''
  const job = jobTitle ? normalizeText(jobTitle) : ''

  const matched = applications.filter((app) => {
    const appCompany = normalizeText(app.companyName)
    const appJob = normalizeText(app.jobTitle)
    const companyHit =
      company.length > 0 &&
      (appCompany.includes(company) || company.includes(appCompany) || company === appCompany)
    const jobHit =
      job.length > 0 &&
      (appJob.includes(job) ||
        job.includes(appJob) ||
        longestCommonSubstringLength(appJob, job) >= 4)
    if (company && job) return companyHit && jobHit
    if (company) return companyHit
    if (job) return jobHit
    return false
  })

  return matched.slice(0, 5).map((app) => ({
    applicationId: app.id,
    companyName: app.companyName,
    jobTitle: app.jobTitle,
    status: app.status,
  }))
}

function detectType(text: string): EmailType {
  const lower = text.toLowerCase()
  if (REJECT_WORDS.some((word) => text.includes(word))) return '拒信'
  if (OFFER_WORDS.some((word) => lower.includes(word.toLowerCase()))) return 'Offer通知'
  if (WRITTEN_WORDS.some((word) => text.includes(word))) return '笔试通知'
  if (INTERVIEW_PATTERN.test(text)) return '面试通知'
  return '无法识别'
}

function detectCompany(text: string, applications: Application[]): string | null {
  const pool = [
    ...applications.map((app) => app.companyName),
    ...KNOWN_COMPANIES,
  ].filter((item, index, array) => array.indexOf(item) === index)

  let best: string | null = null
  pool.forEach((company) => {
    if (text.includes(company) && (!best || company.length > best.length)) best = company
  })
  if (best) return best

  const regex = /([\u4e00-\u9fa5A-Za-z]{2,12})(?:有限责任公司|股份有限公司|有限公司|集团|公司)/
  const matched = regex.exec(text)
  return matched?.[1] ?? null
}

function detectJobTitle(text: string, applications: Application[]): string | null {
  let best: string | null = null
  applications.forEach((app) => {
    if (text.includes(app.jobTitle) && (!best || app.jobTitle.length > best.length)) {
      best = app.jobTitle
    }
  })
  if (best) return best
  const regex = /(后端|前端|算法|测试|产品|运营|Java|C\+\+|客户端|数据)[^\s，。,；;：:]{0,10}(工程师|经理|开发|设计师|分析师|管培生)/
  const matched = regex.exec(text)
  return matched?.[0] ?? null
}

function detectRoundLabel(text: string): { round: 1 | 2 | 3 | null; label: ParseEmailResult['roundLabel'] } {
  if (/HR\s*面|人力面|hr面/i.test(text)) return { round: null, label: 'HR面' }
  if (/三面|第三轮|3\s*面/.test(text)) return { round: 3, label: '三面' }
  if (/二面|第二轮|2\s*面/.test(text)) return { round: 2, label: '二面' }
  if (/一面|初面|第一轮|1\s*面/.test(text)) return { round: 1, label: '一面' }
  if (WRITTEN_WORDS.some((word) => text.includes(word))) return { round: null, label: '笔试' }
  return { round: null, label: null }
}

function detectScheduledAt(text: string): string | null {
  const full = /(\d{4})\s*[年/.-]\s*(\d{1,2})\s*[月/.-]\s*(\d{1,2})\s*日?[^\d]{0,8}(\d{1,2})\s*[:：]\s*(\d{2})/.exec(text)
  if (full) {
    const year = Number(full[1] ?? 0)
    const month = Number(full[2] ?? 1)
    const day = Number(full[3] ?? 1)
    const hour = Number(full[4] ?? 9)
    const minute = Number(full[5] ?? 0)
    if (year > 2000) {
      return new Date(year, month - 1, day, hour, minute).toISOString()
    }
  }

  const short = /(\d{1,2})\s*月\s*(\d{1,2})\s*日[^\d]{0,8}(\d{1,2})\s*[:：]\s*(\d{2})/.exec(text)
  if (short) {
    const month = Number(short[1] ?? 1)
    const day = Number(short[2] ?? 1)
    const hour = Number(short[3] ?? 9)
    const minute = Number(short[4] ?? 0)
    const year = dayjs().year()
    return new Date(year, month - 1, day, hour, minute).toISOString()
  }

  const dateOnly = /(\d{4})\s*[年/.-]\s*(\d{1,2})\s*[月/.-]\s*(\d{1,2})\s*日/.exec(text)
  if (dateOnly) {
    const year = Number(dateOnly[1] ?? 0)
    const month = Number(dateOnly[2] ?? 1)
    const day = Number(dateOnly[3] ?? 1)
    if (year > 2000) return new Date(year, month - 1, day, 10, 0).toISOString()
  }
  return null
}

function detectFormat(text: string): '线上' | '线下' | null {
  if (/线上|视频|腾讯会议|飞书|钉钉|zoom|teams|网络会议/i.test(text)) return '线上'
  if (/线下|现场|到访|地址/.test(text)) return '线下'
  return null
}

function detectLocation(text: string): string | null {
  const link = /https?:\/\/[^\s，。；;）)】]+/.exec(text)
  if (link?.[0]) return link[0]
  const place = /(?:面试地点|地点|地址|会议链接)\s*[:：]\s*([^\n，。；;]{2,80})/.exec(text)
  return place?.[1]?.trim() ?? null
}

export function parseEmailText(emailText: string, applications: Application[]): ParseEmailResult {
  const text = emailText.slice(0, 5000)
  const type = detectType(text)
  const companyName = detectCompany(text, applications)
  const jobTitle = detectJobTitle(text, applications)
  const roundInfo = detectRoundLabel(text)
  const scheduledAt = detectScheduledAt(text)
  const format = detectFormat(text)
  const location = detectLocation(text)

  let confidence = 0.45
  if (type !== '无法识别') confidence += 0.15
  if (companyName) confidence += 0.15
  if (jobTitle) confidence += 0.1
  if (scheduledAt) confidence += 0.12
  if (format) confidence += 0.03
  if (location) confidence += 0.02
  confidence = Math.min(0.95, Number(confidence.toFixed(2)))

  return {
    type,
    companyName,
    jobTitle,
    round: type === '笔试通知' ? null : roundInfo.round,
    roundLabel: type === '笔试通知' ? '笔试' : roundInfo.label,
    scheduledAt,
    format,
    location,
    confidence,
  }
}