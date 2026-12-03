import dayjs from 'dayjs'
import type {
  Application,
  ApplicationDetail,
  ApplicationListItem,
  DashboardStats,
  DashboardTodo,
  FunnelData,
  Interview,
  ListApplicationsResult,
  MatchCandidate,
  ParseEmailResponse,
  ParseImageResponse,
  PrepQuestion,
  PrepQuestionPayload,
  User,
} from '@/types'
import { canTransition, isAppStatus, parseHistory, stringifyHistory } from '@/lib/status'
import { isBase64, isSupportedMime } from '@/lib/image'
import { loadStore, nextId, saveStore } from '@/mocks/db'
import { delay, fail, isRecord, readNumber, readString, requiredString } from '@/mocks/http'
import { matchCandidates, parseEmailText } from '@/mocks/match'
import {
  MOCK_PREP_BEHAVIOR,
  MOCK_PREP_PITFALLS,
  MOCK_PREP_PROJECT,
  MOCK_PREP_TECH,
  MOCK_PREP_TIP,
} from '@/mocks/prep-bank'
import type { MockStore, MockUser } from '@/mocks/seed-data'

export interface MockRequest {
  method: string
  path: string
  query?: Record<string, string | undefined>
  body?: unknown
}

function publicUser(user: MockUser): User {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    education: user.education,
    major: user.major,
    graduateYear: user.graduateYear,
    resumeText: user.resumeText,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  }
}

function requireUser(store: MockStore): MockUser {
  const id = store.sessionUserId
  if (!id) fail('UNAUTHORIZED', '未登录', 401)
  const user = store.users.find((item) => item.id === id)
  if (!user) fail('UNAUTHORIZED', '登录已过期', 401)
  return user
}

function findApplication(store: MockStore, id: string): Application {
  const app = store.applications.find((item) => item.id === id)
  if (!app) fail('NOT_FOUND', '岗位不存在', 404)
  return app
}

function enrichApplication(app: Application, store: MockStore): ApplicationListItem {
  const related = store.interviews
    .filter((interview) => interview.applicationId === app.id)
    .slice()
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())
  const now = Date.now()
  const upcoming = related.find((interview) => new Date(interview.scheduledAt).getTime() >= now)
  return {
    ...app,
    interviewCount: related.length,
    nextInterviewAt: upcoming ? upcoming.scheduledAt : null,
  }
}

function buildPrepPayload(): PrepQuestionPayload {
  return {
    techQuestions: MOCK_PREP_TECH,
    projectQuestions: MOCK_PREP_PROJECT,
    behaviorQuestions: MOCK_PREP_BEHAVIOR,
    pitfalls: MOCK_PREP_PITFALLS,
    prepTip: MOCK_PREP_TIP,
  }
}

function latestPrep(store: MockStore, applicationId: string): PrepQuestion | null {
  const list = store.prepQuestions
    .filter((item) => item.applicationId === applicationId)
    .slice()
    .sort((a, b) => new Date(b.generatedAt).getTime() - new Date(a.generatedAt).getTime())
  return list[0] ?? null
}

function savePrep(store: MockStore, userId: string, applicationId: string): PrepQuestion {
  const record: PrepQuestion = {
    id: nextId('prep', store),
    userId,
    applicationId,
    questions: JSON.stringify(buildPrepPayload()),
    model: 'mock-generator',
    generatedAt: new Date().toISOString(),
  }
  store.prepQuestions.push(record)
  return record
}

function computeTodo(store: MockStore): DashboardTodo[] {
  const now = dayjs()
  const end = now.add(3, 'day').endOf('day')
  return store.interviews
    .filter((interview) => {
      const time = dayjs(interview.scheduledAt)
      const inRange = time.isAfter(now.startOf('day')) && time.isBefore(end)
      const pending = interview.status === '待确认' && time.isAfter(now)
      return inRange || pending
    })
    .slice()
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())
    .map((interview) => {
      const app = store.applications.find((item) => item.id === interview.applicationId)
      return {
        interviewId: interview.id,
        applicationId: interview.applicationId,
        companyName: app?.companyName ?? '未知公司',
        jobTitle: app?.jobTitle ?? '未知岗位',
        interviewType: interview.interviewType,
        scheduledAt: interview.scheduledAt,
        status: interview.status,
      }
    })
}

function computeStats(store: MockStore): DashboardStats {
  const total = store.applications.length
  const written = store.applications.filter((app) => app.status === '笔试').length
  const interviewing = store.applications.filter((app) => app.status === '面试中').length
  const offers = store.applications.filter((app) => app.status === 'Offer' || app.status === '已接受').length

  const statusDistribution = ['待投递', '已投递', '笔试', '面试中', 'Offer', '已接受', '已拒绝', '已放弃'].map(
    (status) => ({
      status,
      count: store.applications.filter((app) => app.status === status).length,
    }),
  )

  const upcomingInterviews = store.interviews
    .filter((interview) => new Date(interview.scheduledAt).getTime() >= Date.now())
    .slice()
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())
    .slice(0, 3)
    .map((interview) => {
      const app = store.applications.find((item) => item.id === interview.applicationId)
      return {
        ...interview,
        companyName: app?.companyName ?? '未知公司',
        jobTitle: app?.jobTitle ?? '未知岗位',
      }
    })

  const todayInterviews = store.interviews
    .filter(
      (interview) =>
        interview.status !== '已取消' && dayjs(interview.scheduledAt).isSame(dayjs(), 'day'),
    )
    .slice()
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())
    .map((interview) => {
      const app = store.applications.find((item) => item.id === interview.applicationId)
      return {
        ...interview,
        companyName: app?.companyName ?? '未知公司',
        jobTitle: app?.jobTitle ?? '未知岗位',
      }
    })

  return {
    total,
    written,
    interviewing,
    offers,
    statusDistribution,
    upcomingInterviews,
    todayInterviews,
    todos: computeTodo(store),
  }
}

function computeFunnel(store: MockStore): FunnelData {
  const total = store.applications.length
  const written = store.applications.filter((app) => parseHistory(app.statusHistory).some((h) => h.status === '笔试')).length
  const interviewed = store.applications.filter((app) => parseHistory(app.statusHistory).some((h) => h.status === '面试中')).length
  const offer = store.applications.filter((app) => parseHistory(app.statusHistory).some((h) => h.status === 'Offer')).length

  return {
    total,
    written,
    interviewed,
    offer,
    conversion: {
      totalToWritten: total === 0 ? 0 : written / total,
      writtenToInterviewed: written === 0 ? 0 : interviewed / written,
      interviewedToOffer: interviewed === 0 ? 0 : offer / interviewed,
    },
  }
}

function csvCell(value: string | number | null): string {
  if (value === null) return ''
  const text = String(value)
  if (text.includes(',') || text.includes('"') || text.includes('\n')) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

function buildExport(store: MockStore, format: string): { filename: string; mime: string; content: string } {
  const applications = store.applications
  const interviews = store.interviews

  if (format === 'csv') {
    const header = ['公司', '岗位', '渠道', '状态', '地点', '薪资', '标签', '投递时间', '更新时间', '面试次数']
    const rows = applications.map((app) => [
      app.companyName,
      app.jobTitle,
      app.channel,
      app.status,
      app.location,
      app.salaryRange,
      app.tags,
      app.appliedAt,
      app.updatedAt,
      String(interviews.filter((item) => item.applicationId === app.id).length),
    ])
    const content = `\ufeff${[header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')}`
    return { filename: 'jobhunter-applications.csv', mime: 'text/csv;charset=utf-8', content }
  }

  const content = JSON.stringify({ applications, interviews }, null, 2)
  return { filename: 'jobhunter-compass.json', mime: 'application/json;charset=utf-8', content }
}

function handleAuth(store: MockStore, method: string, path: string, body: unknown): unknown {
  if (path === '/api/auth/register' && method === 'POST') {
    const payload = isRecord(body) ? body : {}
    const name = requiredString(payload, 'name', '昵称')
    const email = requiredString(payload, 'email', '邮箱').toLowerCase()
    const password = requiredString(payload, 'password', '密码')
    if (!email.includes('@')) fail('INVALID_BODY', '邮箱格式不正确')
    if (password.length < 6) fail('INVALID_BODY', '密码至少 6 位')
    if (store.users.some((user) => user.email === email)) fail('DUPLICATE_EMAIL', '该邮箱已注册', 409)

    const now = new Date().toISOString()
    const user: MockUser = {
      id: nextId('user', store),
      name,
      email,
      password,
      education: null,
      major: null,
      graduateYear: null,
      resumeText: null,
      createdAt: now,
      updatedAt: now,
    }
    store.users.push(user)
    store.sessionUserId = user.id
    saveStore(store)
    return { user: publicUser(user), token: 'mock-token' }
  }

  if (path === '/api/auth/login' && method === 'POST') {
    const payload = isRecord(body) ? body : {}
    const email = requiredString(payload, 'email', '邮箱').toLowerCase()
    const password = requiredString(payload, 'password', '密码')
    const user = store.users.find((item) => item.email === email)
    if (!user || user.password !== password) fail('UNAUTHORIZED', '邮箱或密码错误', 401)
    store.sessionUserId = user.id
    saveStore(store)
    return { user: publicUser(user), token: 'mock-token' }
  }

  if (path === '/api/auth/logout' && method === 'POST') {
    store.sessionUserId = null
    saveStore(store)
    return { success: true }
  }

  if (path === '/api/auth/me' && method === 'GET') {
    const user = requireUser(store)
    return {
      user: publicUser(user),
      stats: {
        totalApplications: store.applications.length,
        interviewing: store.applications.filter((app) => app.status === '面试中').length,
        offers: store.applications.filter((app) => app.status === 'Offer' || app.status === '已接受').length,
      },
    }
  }

  if (path === '/api/auth/me' && method === 'PUT') {
    const user = requireUser(store)
    const payload = isRecord(body) ? body : {}
    user.name = readString(payload, 'name')?.trim() || user.name
    user.education = readString(payload, 'education') ?? user.education
    user.major = readString(payload, 'major') ?? user.major
    user.graduateYear = readNumber(payload, 'graduateYear') ?? user.graduateYear
    user.resumeText = readString(payload, 'resumeText') ?? user.resumeText
    user.updatedAt = new Date().toISOString()
    saveStore(store)
    return publicUser(user)
  }

  return null
}

function handleApplications(
  store: MockStore,
  method: string,
  path: string,
  query: Record<string, string | undefined>,
  body: unknown,
): unknown {
  if (path === '/api/applications' && method === 'GET') {
    requireUser(store)
    const q = (query.q ?? '').trim().toLowerCase()
    const status = query.status ?? ''
    const statusFilters = status
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0 && item !== '全部')
    const channel = query.channel ?? ''
    const page = Math.max(1, Number(query.page ?? 1) || 1)
    const pageSize = Math.min(50, Math.max(1, Number(query.pageSize ?? 10) || 10))

    const filtered = store.applications
      .filter((app) => {
        const matchQuery =
          q.length === 0 ||
          app.companyName.toLowerCase().includes(q) ||
          app.jobTitle.toLowerCase().includes(q)
        const matchStatus = statusFilters.length === 0 || statusFilters.includes(app.status)
        const matchChannel = channel.length === 0 || channel === '全部' || app.channel === channel
        return matchQuery && matchStatus && matchChannel
      })
      .slice()
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())

    const start = (page - 1) * pageSize
    const items = filtered.slice(start, start + pageSize).map((app) => enrichApplication(app, store))
    const result: ListApplicationsResult = {
      items,
      total: filtered.length,
      page,
      pageSize,
    }
    return result
  }

  if (path === '/api/applications' && method === 'POST') {
    const user = requireUser(store)
    const payload = isRecord(body) ? body : {}
    const companyName = requiredString(payload, 'companyName', '公司名称')
    const jobTitle = requiredString(payload, 'jobTitle', '岗位名称')
    const channel = requiredString(payload, 'channel', '投递渠道')
    const now = new Date().toISOString()

    const application: Application = {
      id: nextId('app', store),
      userId: user.id,
      companyName,
      jobTitle,
      channel,
      jdText: readString(payload, 'jdText') ?? null,
      salaryRange: readString(payload, 'salaryRange') ?? null,
      location: readString(payload, 'location') ?? null,
      status: '待投递',
      statusHistory: stringifyHistory([{ status: '待投递', time: now, note: '创建岗位' }]),
      tags: readString(payload, 'tags') ?? '',
      note: readString(payload, 'note') ?? null,
      appliedAt: null,
      createdAt: now,
      updatedAt: now,
    }
    store.applications.push(application)
    saveStore(store)
    return application
  }

  const statusMatch = /^\/api\/applications\/([^/]+)\/status$/.exec(path)
  if (statusMatch && method === 'PATCH') {
    requireUser(store)
    const id = statusMatch[1] ?? ''
    const app = findApplication(store, id)
    const payload = isRecord(body) ? body : {}
    const to = requiredString(payload, 'to', '目标状态')
    if (!isAppStatus(app.status)) fail('INTERNAL_ERROR', '数据状态异常', 500)
    if (!isAppStatus(to)) fail('INVALID_BODY', '目标状态不合法')
    if (!canTransition(app.status, to)) {
      fail('INVALID_STATUS_TRANSITION', `不允许从「${app.status}」变更为「${to}」`)
    }

    const history = parseHistory(app.statusHistory)
    history.push({
      status: to,
      time: new Date().toISOString(),
      note: readString(payload, 'note') ?? '',
    })
    app.status = to
    app.statusHistory = stringifyHistory(history)
    app.appliedAt = app.appliedAt ?? (to === '已投递' ? new Date().toISOString() : null)
    app.updatedAt = new Date().toISOString()
    saveStore(store)
    return app
  }

  const prepMatch = /^\/api\/applications\/([^/]+)\/prep-questions$/.exec(path)
  if (prepMatch) {
    const user = requireUser(store)
    const id = prepMatch[1] ?? ''
    findApplication(store, id)
    if (method === 'GET') {
      const record = latestPrep(store, id)
      return record
    }
    if (method === 'POST') {
      const record = savePrep(store, user.id, id)
      saveStore(store)
      return { ...buildPrepPayload(), model: record.model, generatedAt: record.generatedAt, fallback: false }
    }
  }

  const detailMatch = /^\/api\/applications\/([^/]+)$/.exec(path)
  if (detailMatch) {
    requireUser(store)
    const id = detailMatch[1] ?? ''
    const app = findApplication(store, id)

    if (method === 'GET') {
      const interviews = store.interviews
        .filter((interview) => interview.applicationId === id)
        .slice()
        .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())
      const detail: ApplicationDetail = {
        application: app,
        interviews,
        prepQuestion: latestPrep(store, id),
      }
      return detail
    }

    if (method === 'PUT') {
      const payload = isRecord(body) ? body : {}
      const companyName = readString(payload, 'companyName')
      const jobTitle = readString(payload, 'jobTitle')
      const channel = readString(payload, 'channel')
      const jdText = readString(payload, 'jdText')
      const salaryRange = readString(payload, 'salaryRange')
      const location = readString(payload, 'location')
      const tags = readString(payload, 'tags')
      const note = readString(payload, 'note')
      if (companyName !== undefined) app.companyName = companyName
      if (jobTitle !== undefined) app.jobTitle = jobTitle
      if (channel !== undefined) app.channel = channel
      if (jdText !== undefined) app.jdText = jdText
      if (salaryRange !== undefined) app.salaryRange = salaryRange
      if (location !== undefined) app.location = location
      if (tags !== undefined) app.tags = tags
      if (note !== undefined) app.note = note
      app.updatedAt = new Date().toISOString()
      saveStore(store)
      return app
    }

    if (method === 'DELETE') {
      store.applications = store.applications.filter((item) => item.id !== id)
      store.interviews = store.interviews.filter((item) => item.applicationId !== id)
      store.prepQuestions = store.prepQuestions.filter((item) => item.applicationId !== id)
      saveStore(store)
      return { success: true }
    }
  }

  return null
}

function handleInterviews(
  store: MockStore,
  method: string,
  path: string,
  query: Record<string, string | undefined>,
  body: unknown,
): unknown {
  if (path === '/api/interviews' && method === 'GET') {
    requireUser(store)
    const applicationId = query.applicationId ?? ''
    const month = query.month ?? ''
    const items = store.interviews
      .filter((interview) => {
        const matchApp = applicationId.length === 0 || interview.applicationId === applicationId
        const matchMonth = month.length === 0 || dayjs(interview.scheduledAt).format('YYYY-MM') === month
        return matchApp && matchMonth
      })
      .slice()
      .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())
      .map((interview) => {
        const app = store.applications.find((item) => item.id === interview.applicationId)
        return { ...interview, companyName: app?.companyName ?? '未知公司', jobTitle: app?.jobTitle ?? '未知岗位' }
      })
    return items
  }

  if (path === '/api/interviews' && method === 'POST') {
    const user = requireUser(store)
    const payload = isRecord(body) ? body : {}
    const applicationId = requiredString(payload, 'applicationId', '关联岗位')
    const interviewType = requiredString(payload, 'interviewType', '面试类型')
    const scheduledAtRaw = requiredString(payload, 'scheduledAt', '面试时间')
    const format = requiredString(payload, 'format', '面试形式')
    const app = store.applications.find((item) => item.id === applicationId)
    if (!app) fail('NOT_FOUND', '岗位不存在', 404)

    const now = new Date().toISOString()
    const interview: Interview = {
      id: nextId('int', store),
      userId: user.id,
      applicationId,
      round: readNumber(payload, 'round') ?? null,
      interviewType,
      scheduledAt: new Date(scheduledAtRaw).toISOString(),
      duration: readNumber(payload, 'duration') ?? null,
      format,
      location: readString(payload, 'location') ?? null,
      status: readString(payload, 'status') ?? '待确认',
      feedback: null,
      result: null,
      createdAt: now,
      updatedAt: now,
    }
    store.interviews.push(interview)
    saveStore(store)
    return interview
  }

  const match = /^\/api\/interviews\/([^/]+)$/.exec(path)
  if (match) {
    requireUser(store)
    const id = match[1] ?? ''
    const interview = store.interviews.find((item) => item.id === id)
    if (!interview) fail('NOT_FOUND', '面试记录不存在', 404)

    if (method === 'PUT') {
      const payload = isRecord(body) ? body : {}
      const type = readString(payload, 'interviewType')
      const scheduledAt = readString(payload, 'scheduledAt')
      const format = readString(payload, 'format')
      const location = readString(payload, 'location')
      const status = readString(payload, 'status')
      const feedback = readString(payload, 'feedback')
      const result = readString(payload, 'result')
      const round = readNumber(payload, 'round')
      const duration = readNumber(payload, 'duration')
      if (type !== undefined) interview.interviewType = type
      if (scheduledAt !== undefined) interview.scheduledAt = new Date(scheduledAt).toISOString()
      if (format !== undefined) interview.format = format
      if (location !== undefined) interview.location = location
      if (status !== undefined) interview.status = status
      if (feedback !== undefined) interview.feedback = feedback
      if (result !== undefined) interview.result = result
      if (round !== undefined) interview.round = round
      if (duration !== undefined) interview.duration = duration
      interview.updatedAt = new Date().toISOString()
      saveStore(store)
      return interview
    }

    if (method === 'DELETE') {
      store.interviews = store.interviews.filter((item) => item.id !== id)
      saveStore(store)
      return { success: true }
    }
  }

  return null
}

const VISION_SAMPLES = [
  `【腾讯】面试通知

您好，演示用户：

感谢您投递腾讯后端开发工程师岗位。现邀请您参加一面（技术面）。
时间：2026年11月15日 14:00
形式：线上
会议链接：https://meeting.tencent.com/abc-defg-hij

腾讯招聘团队`,
  `【美团】笔试通知

您好，演示用户：

感谢您投递美团后端开发工程师岗位。现邀请您参加在线笔试。
时间：2026年11月18日 19:00
形式：线上
笔试链接：https://exam.meituan.com/abc123

美团招聘团队`,
  `恭喜您通过小米 Java 开发工程师岗位的全部面试！

我们很高兴向您发出录用意向书，请于 3 个工作日内回复确认。

小米集团人力资源部`,
]

const VISION_FALLBACK_RESULT = {
  type: '无法识别',
  companyName: null,
  jobTitle: null,
  round: null,
  roundLabel: null,
  scheduledAt: null,
  format: null,
  location: null,
  confidence: 0,
} as const

function handleAi(store: MockStore, method: string, path: string, body: unknown): unknown {
  if (path === '/api/ai/parse-email' && method === 'POST') {
    requireUser(store)
    const payload = isRecord(body) ? body : {}
    const emailText = requiredString(payload, 'emailText', '邮件内容')
    if (emailText.length < 10) fail('INVALID_BODY', '邮件内容太短，至少 10 个字符')
    if (emailText.length > 5000) fail('INVALID_BODY', '邮件内容超过 5000 字，请截断后重试')

    const result = parseEmailText(emailText, store.applications)
    const candidates: MatchCandidate[] = matchCandidates(result.companyName, result.jobTitle, store.applications)
    const response: ParseEmailResponse = { result, candidates, fallback: false }
    return response
  }

  if (path === '/api/ai/parse-image' && method === 'POST') {
    requireUser(store)
    const payload = isRecord(body) ? body : {}
    const imageBase64 = requiredString(payload, 'imageBase64', '图片数据')
    if (imageBase64.length < 100) fail('INVALID_BODY', '图片数据为空')
    if (imageBase64.length > 2_800_000) fail('IMAGE_TOO_LARGE', '图片过大，请压缩后重试', 413)
    const mimeType = requiredString(payload, 'mimeType', '图片格式')
    if (!isSupportedMime(mimeType)) fail('INVALID_BODY', '仅支持 PNG / JPG / WEBP 格式的图片')
    if (!isBase64(imageBase64)) fail('INVALID_BODY', '图片数据格式不正确')

    const hint = readString(payload, 'hint')
    if (hint === 'fallback') {
      const response: ParseImageResponse = {
        text: '',
        result: { ...VISION_FALLBACK_RESULT, fallback: true },
        candidates: [],
        fallback: true,
        model: 'mock-vision',
      }
      return response
    }

    const sample =
      VISION_SAMPLES[imageBase64.length % VISION_SAMPLES.length] ?? VISION_SAMPLES[0] ?? ''
    const result = { ...parseEmailText(sample, store.applications), fallback: false }
    const candidates: MatchCandidate[] = matchCandidates(
      result.companyName,
      result.jobTitle,
      store.applications,
    )
    const response: ParseImageResponse = {
      text: sample,
      result,
      candidates,
      fallback: false,
      model: 'mock-vision',
    }
    return response
  }

  if (path === '/api/ai/generate-questions' && method === 'POST') {
    const user = requireUser(store)
    const payload = isRecord(body) ? body : {}
    const applicationId = requiredString(payload, 'applicationId', '关联岗位')
    findApplication(store, applicationId)
    const record = savePrep(store, user.id, applicationId)
    saveStore(store)
    return { ...buildPrepPayload(), model: record.model, generatedAt: record.generatedAt, fallback: false }
  }

  return null
}

function handleStats(
  store: MockStore,
  method: string,
  path: string,
  query: Record<string, string | undefined>,
): unknown {
  if (method !== 'GET') return null

  if (path === '/api/dashboard/stats') {
    requireUser(store)
    return computeStats(store)
  }
  if (path === '/api/dashboard/todos') {
    requireUser(store)
    return computeTodo(store)
  }
  if (path === '/api/analytics/funnel') {
    requireUser(store)
    return computeFunnel(store)
  }
  if (path === '/api/export') {
    requireUser(store)
    return buildExport(store, query.format ?? 'json')
  }
  return null
}

export async function handleMockRequest(request: MockRequest): Promise<unknown> {
  await delay()
  const store = loadStore()
  const { method, path, query = {}, body } = request

  const authResult = handleAuth(store, method, path, body)
  if (authResult !== null) return authResult

  const appResult = handleApplications(store, method, path, query, body)
  if (appResult !== null) return appResult

  const interviewResult = handleInterviews(store, method, path, query, body)
  if (interviewResult !== null) return interviewResult

  const aiResult = handleAi(store, method, path, body)
  if (aiResult !== null) return aiResult

  const statsResult = handleStats(store, method, path, query)
  if (statsResult !== null) return statsResult

  fail('NOT_FOUND', `Mock 接口未实现：${method} ${path}`, 404)
}