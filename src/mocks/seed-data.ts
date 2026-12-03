import type { Application, Interview, PrepQuestion, User } from '@/types'
import type { AppStatus, StatusHistoryItem } from '@/lib/status'
import { stringifyHistory } from '@/lib/status'
import {
  MOCK_PREP_BEHAVIOR,
  MOCK_PREP_PITFALLS,
  MOCK_PREP_PROJECT,
  MOCK_PREP_TECH,
  MOCK_PREP_TIP,
} from '@/mocks/prep-bank'

export interface MockUser extends User {
  password: string
}

export interface MockStore {
  version: number
  users: MockUser[]
  applications: Application[]
  interviews: Interview[]
  prepQuestions: PrepQuestion[]
  sessionUserId: string | null
}

const DAY = 86_400_000

const COMPANIES = [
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

const JOBS = [
  '后端开发工程师',
  '前端开发工程师',
  '算法工程师',
  '产品经理',
  '测试开发工程师',
  'Java 开发工程师',
  'C++ 开发工程师',
  '数据分析师',
  '客户端开发工程师',
  '运营管培生',
]

const CHANNEL_POOL = ['BOSS直聘', '官网', '内推', '牛客', '其他'] as const

const LOCATION_POOL = ['西安', '深圳', '北京', '杭州', '上海', '成都', '武汉', '南京']

const SALARY_POOL = ['15-25K', '18-30K', '20-35K', '12-20K', '25-40K', '面议']

const TAG_POOL = ['心仪,大厂', '保底', '急招', '已内推', '心仪', '']

const JD_POOL = [
  '负责核心业务服务的设计与开发，参与高并发场景下的性能优化；要求熟悉 Java/Go 至少一门语言，掌握 MySQL、Redis 与常用中间件，具备良好的工程习惯。',
  '负责 Web 前端应用开发，参与组件库与工程化建设；要求熟练掌握 React/TypeScript，理解浏览器渲染原理，有性能优化经验者优先。',
  '参与推荐/搜索算法研发，负责特征工程与模型迭代；要求熟悉机器学习基础，掌握 Python 与至少一种深度学习框架。',
  '负责产品需求分析与方案设计，推动跨团队协作落地；要求逻辑清晰、沟通能力强，有校园项目或实习经历者优先。',
  '负责自动化测试体系搭建，保障交付质量；要求熟悉测试理论与至少一种编程语言，了解持续集成流程。',
]

interface SeedSpec {
  status: AppStatus
  path: AppStatus[]
  daysAgo: number
}

interface StatusRatio {
  status: AppStatus
  ratio: number
}

export const MOCK_SEED_COUNT = 83

const STATUS_RATIOS: StatusRatio[] = [
  { status: '待投递', ratio: 0.06 },
  { status: '已投递', ratio: 0.46 },
  { status: '笔试', ratio: 0.11 },
  { status: '面试中', ratio: 0.14 },
  { status: 'Offer', ratio: 0.02 },
  { status: '已接受', ratio: 0.02 },
  { status: '已拒绝', ratio: 0.14 },
  { status: '已放弃', ratio: 0.05 },
]

function buildPath(status: AppStatus, index: number): AppStatus[] {
  if (status === '待投递') return ['待投递']
  if (status === '已投递') return ['待投递', '已投递']
  if (status === '笔试') return ['待投递', '已投递', '笔试']
  if (status === '面试中') {
    return index % 2 === 0
      ? ['待投递', '已投递', '笔试', '面试中']
      : ['待投递', '已投递', '面试中']
  }
  if (status === 'Offer') return ['待投递', '已投递', '笔试', '面试中', 'Offer']
  if (status === '已接受') return ['待投递', '已投递', '笔试', '面试中', 'Offer', '已接受']
  if (status === '已拒绝') {
    return index % 2 === 0
      ? ['待投递', '已投递', '已拒绝']
      : ['待投递', '已投递', '笔试', '面试中', '已拒绝']
  }
  return ['待投递', '已放弃']
}

function buildSpecs(): SeedSpec[] {
  const statuses: AppStatus[] = []
  let assigned = 0

  STATUS_RATIOS.forEach(({ status, ratio }) => {
    const amount = Math.floor(MOCK_SEED_COUNT * ratio)
    assigned += amount
    for (let i = 0; i < amount; i += 1) statuses.push(status)
  })

  for (let i = 0; i < MOCK_SEED_COUNT - assigned; i += 1) statuses.push('已投递')

  return statuses.map((status, index) => ({
    status,
    path: buildPath(status, index),
    daysAgo: status === 'Offer' ? 10 : status === '已接受' ? 12 : 1 + (index % 45),
  }))
}

const SPECS = buildSpecs()

function at(daysAgo: number): number {
  return Date.now() - daysAgo * DAY
}

function buildTimeline(path: AppStatus[], createdAtMs: number, updatedAtMs: number): StatusHistoryItem[] {
  if (path.length === 1) {
    const only = path[0] ?? '待投递'
    return [{ status: only, time: new Date(createdAtMs).toISOString(), note: '' }]
  }
  const span = Math.max(updatedAtMs - createdAtMs, path.length)
  const step = Math.floor(span / (path.length - 1))
  return path.map((status, index) => ({
    status,
    time: new Date(createdAtMs + step * index).toISOString(),
    note: index === 0 ? '创建岗位' : '',
  }))
}

function buildUser(): MockUser {
  const created = new Date(at(90)).toISOString()
  return {
    id: 'user_demo',
    name: '演示用户',
    email: 'demo@example.com',
    password: '123456',
    education: '本科',
    major: '计算机科学与技术',
    graduateYear: 2027,
    resumeText:
      '某高校 计算机科学与技术 本科，2027 届。\n熟悉 Java、TypeScript，掌握 Spring Boot、React 与 MySQL。\n校园项目：基于 Next.js 的校园二手交易平台，负责后端接口与商品搜索模块，使用 Redis 缓存热点数据，接口平均响应从 320ms 降至 90ms。\n实习经历：某互联网公司后端开发实习生，参与订单服务重构，补充单元测试覆盖率至 70%。',
    createdAt: created,
    updatedAt: created,
  }
}

function buildApplications(userId: string): { applications: Application[]; interviews: Interview[]; prepQuestions: PrepQuestion[] } {
  const applications: Application[] = []
  const interviews: Interview[] = []
  const prepQuestions: PrepQuestion[] = []
  let interviewSeq = 1
  let interviewingRank = 0

  SPECS.forEach((spec, index) => {
    const createdMs = at(spec.daysAgo + 6)
    const updatedMs = at(spec.daysAgo)
    const history = buildTimeline(spec.path, createdMs, updatedMs)
    const appliedItem = history.find((item) => item.status === '已投递')
    const company = COMPANIES[index % COMPANIES.length] ?? '未知公司'
    const jobTitle = JOBS[index % JOBS.length] ?? '未知岗位'
    const channel = CHANNEL_POOL[index % CHANNEL_POOL.length] ?? '其他'
    const location = LOCATION_POOL[index % LOCATION_POOL.length] ?? '西安'
    const salaryRange = SALARY_POOL[index % SALARY_POOL.length] ?? '面议'
    const tags = TAG_POOL[index % TAG_POOL.length] ?? ''

    const application: Application = {
      id: `app_${index + 1}`,
      userId,
      companyName: company,
      jobTitle,
      channel,
      jdText: index % 3 === 0 ? (JD_POOL[index % JD_POOL.length] ?? null) : null,
      salaryRange,
      location,
      status: spec.status,
      statusHistory: stringifyHistory(history),
      tags,
      note: index % 5 === 0 ? '关注岗位，准备投递' : null,
      appliedAt: appliedItem ? appliedItem.time : null,
      createdAt: new Date(createdMs).toISOString(),
      updatedAt: new Date(updatedMs).toISOString(),
    }
    applications.push(application)

    const addInterview = (
      round: number | null,
      type: string,
      offsetDays: number,
      format: string,
      status: string,
      result: string | null,
      exactIso?: string,
    ) => {
      const scheduledAt = exactIso ?? new Date(Date.now() + offsetDays * DAY).toISOString()
      interviews.push({
        id: `int_${interviewSeq}`,
        userId,
        applicationId: application.id,
        round,
        interviewType: type,
        scheduledAt,
        duration: type === '笔试' ? 90 : 45,
        format,
        location: format === '线上' ? 'https://meeting.tencent.com/abc-defg-hij' : `${location}市高新区创新大厦 12 层`,
        status,
        feedback: null,
        result,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      interviewSeq += 1
    }

    if (spec.status === '面试中') {
      if (interviewingRank < 2) {
        const minutesAhead = interviewingRank === 0 ? 75 : 200
        const todayTarget = new Date(Date.now() + minutesAhead * 60_000)
        if (todayTarget.getDate() !== new Date().getDate()) {
          todayTarget.setHours(23, 30, 0, 0)
        }
        addInterview(1, '技术面', 0, '线上', '已确认', null, todayTarget.toISOString())
      } else {
        addInterview(1, '技术面', 2 + (index % 5), index % 2 === 0 ? '线上' : '线下', index % 3 === 0 ? '待确认' : '已确认', null)
      }
      interviewingRank += 1
    }
    if (spec.status === 'Offer' || spec.status === '已接受') {
      const interviewingAt = history.find((item) => item.status === '面试中')?.time
      const offerAt = history.find((item) => item.status === 'Offer')?.time
      const start = interviewingAt ? new Date(interviewingAt).getTime() : Date.now() - (spec.daysAgo + 4) * DAY
      const end = offerAt ? new Date(offerAt).getTime() : Date.now() - spec.daysAgo * DAY
      const span = Math.max(end - start, 2 * DAY)
      addInterview(1, '技术面', 0, '线上', '已完成', '通过', new Date(start + span * 0.25).toISOString())
      addInterview(2, 'HR面', 0, '线上', '已完成', '通过', new Date(start + span * 0.65).toISOString())
    }
    if (spec.status === '笔试') {
      addInterview(null, '笔试', 1 + (index % 3), '线上', '待确认', null)
    }
    if (spec.status === '已拒绝' && spec.path.includes('面试中')) {
      addInterview(1, '技术面', -6, '线上', '已完成', '未通过')
    }
  })

  const prepTargets = applications.filter((item) => item.status === '面试中' || item.status === 'Offer').slice(0, 2)
  prepTargets.forEach((item, index) => {
    prepQuestions.push({
      id: `prep_${index + 1}`,
      userId,
      applicationId: item.id,
      questions: JSON.stringify({
        techQuestions: MOCK_PREP_TECH,
        projectQuestions: MOCK_PREP_PROJECT,
        behaviorQuestions: MOCK_PREP_BEHAVIOR,
        pitfalls: MOCK_PREP_PITFALLS,
        prepTip: MOCK_PREP_TIP,
      }),
      model: 'mock-generator',
      generatedAt: new Date(at(index + 1)).toISOString(),
    })
  })

  return { applications, interviews, prepQuestions }
}

export const MOCK_STORE_VERSION = 4

export function buildSeedStore(): MockStore {
  const user = buildUser()
  const { applications, interviews, prepQuestions } = buildApplications(user.id)
  return {
    version: MOCK_STORE_VERSION,
    users: [user],
    applications,
    interviews,
    prepQuestions,
    sessionUserId: null,
  }
}