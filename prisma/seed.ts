import { randomUUID } from 'node:crypto'
import { PrismaClient } from '@prisma/client'
import type { Prisma } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { APP_STATUS, type AppStatus } from '../src/lib/status'
import { FALLBACK_PREP } from '../src/server/ai/fallback'

const prisma = new PrismaClient()
const DAY = 86_400_000

type Category = '私企' | '国企' | '央企' | '公务员' | '事业编' | '部队文职'

const CATEGORIES: Category[] = ['私企', '国企', '央企', '公务员', '事业编', '部队文职']

const CATEGORY_RATIOS: Record<Category, number> = {
  私企: 0.3,
  国企: 0.16,
  央企: 0.14,
  公务员: 0.14,
  事业编: 0.14,
  部队文职: 0.12,
}

const UNITS: Record<Category, string[]> = {
  私企: [
    '腾讯', '字节跳动', '阿里巴巴', '美团', '华为', '小米', '滴滴', '京东', '网易', '百度',
    '快手', '拼多多', '蔚来', '大疆', 'OPPO', 'vivo', '中兴通讯', '携程', '小红书', '商汤科技',
    '科大讯飞', '海康威视', '比亚迪', 'Shein', '深信服',
  ],
  国企: [
    '中国电信', '中国移动', '中国联通', '国家电网', '南方电网', '中国石油', '中国石化',
    '中国建筑', '中国中铁', '中国交建', '国家能源集团', '中国邮政', '东方航空', '南方航空', '中国中车',
  ],
  央企: [
    '中国航天科技集团', '中国航天科工集团', '中国电子科技集团', '中国兵器工业集团', '中国船舶集团',
    '中国核工业集团', '中国华能集团', '中国大唐集团', '中国华电集团', '国家电投集团',
    '中国三峡集团', '中国商飞', '中国中化集团', '招商局集团', '华润集团',
  ],
  公务员: [
    '西安市税务局', '深圳市财政局', '杭州市委组织部', '成都市市场监督管理局', '武汉市发展和改革委员会',
    '南京市人力资源和社会保障局', '广州市生态环境局', '西安市审计局', '重庆市统计局', '上海海关',
    '北京市朝阳区人民法院', '深圳市人民检察院', '成都市司法局', '武汉市交通运输局', '西安市医疗保障局',
  ],
  事业编: [
    '某高校', '某职业技术学院', '西安市第一人民医院', '成都市疾病预防控制中心', '陕西省科学院',
    '杭州市图书馆', '南京市博物馆', '广州日报社', '武汉市规划研究院', '西安市质量技术监督检验院',
    '某中学', '四川省农业科学院', '西安市气象局', '陕西省档案馆', '深圳市社会保险基金管理局',
  ],
  部队文职: [
    '某高校附属医院', '某国防科研院校', '军事科学院某研究所', '海军某基地', '陆军某部政治工作部',
    '某工程院校', '联勤保障部队某中心', '西部战区总医院', '某武警院校', '某空军院校',
  ],
}

const JOBS: Record<Category, string[]> = {
  私企: [
    '后端开发工程师', '前端开发工程师', '算法工程师', '产品经理', '测试开发工程师',
    'Java 开发工程师', 'C++ 开发工程师', '数据分析师', '客户端开发工程师', '运营管培生',
  ],
  国企: [
    '电气工程师', '通信工程师', '财务管理岗', '人力资源管理岗', '行政管理岗',
    '法务专员', '市场营销岗', '信息技术岗', '项目管理岗', '审计专员',
  ],
  央企: [
    '研发工程师', '工艺工程师', '质量工程师', '供应链管理岗', '财务分析岗',
    '战略规划岗', '信息化管理岗', '安全管理岗', '人力资源岗', '法务岗',
  ],
  公务员: [
    '一级行政执法员', '综合管理岗', '财政管理岗', '组织人事岗', '市场监管岗',
    '警务技术岗', '发展规划岗', '社会保障岗', '环境监测岗', '审计业务岗',
    '统计分析岗', '海关监管岗', '法官助理', '检察官助理', '司法行政岗', '交通运输管理岗',
  ],
  事业编: [
    '专任教师', '实验技术员', '临床医师', '公共卫生管理岗', '科研助理',
    '图书管理员', '文物修复师', '记者编辑', '规划设计员', '质量检验员',
    '中学教师', '农业技术推广员', '气象观测员', '档案管理员', '社保经办员',
  ],
  部队文职: [
    '助理工程师', '讲师', '研究实习员', '医师', '护师',
    '会计师', '翻译', '新闻编辑', '图书档案管理员', '工程技术员',
  ],
}

const CHANNELS: Record<Category, string[]> = {
  私企: ['BOSS直聘', '官网', '内推', '牛客', '其他'],
  国企: ['国企校招', '官网', '内推', '校园宣讲', '其他'],
  央企: ['央企校招', '官网', '内推', '校园宣讲', '其他'],
  公务员: ['国考', '省考', '选调生', '其他'],
  事业编: ['事业单位统考', '单位官网', '校园招聘', '其他'],
  部队文职: ['军队文职招考', '官网', '其他'],
}

const SALARIES: Record<Category, string[]> = {
  私企: ['15-25K', '18-30K', '20-35K', '12-20K', '25-40K', '面议'],
  国企: ['8-12K', '10-15K', '12-18K', '面议'],
  央企: ['10-15K', '12-18K', '15-22K', '面议'],
  公务员: ['按国家规定', '面议'],
  事业编: ['事业单位标准', '面议'],
  部队文职: ['军队文职人员标准', '面议'],
}

const JDS: Record<Category, string[]> = {
  私企: [
    '负责核心业务服务的设计与开发，参与高并发场景下的性能优化；要求熟悉 Java/Go 至少一门语言，掌握 MySQL、Redis 与常用中间件，具备良好的工程习惯。',
    '负责 Web 前端应用开发，参与组件库与工程化建设；要求熟练掌握 React/TypeScript，理解浏览器渲染原理，有性能优化经验者优先。',
  ],
  国企: [
    '负责电力系统 / 通信网络的运行维护与技术改造；要求电气工程、通信工程等相关专业，熟悉行业标准，具备现场协作能力。',
    '负责财务核算、预算管理与内控审计；要求会计学、财务管理相关专业，熟悉国家财税政策，工作细致严谨。',
  ],
  央企: [
    '参与重大装备 / 工程项目的研发与工艺设计；要求相关工科专业，具备扎实的理论基础与项目实践经历，能适应项目现场工作。',
    '负责供应链、质量或安全体系管理；要求管理科学与工程、工业工程等专业，具备数据分析与跨部门协调能力。',
  ],
  公务员: [
    '从事行政执法、综合管理或政策研究工作；要求符合公务员录用条件，具备较强的文字表达、沟通协调与抗压能力。',
    '负责财政、审计、统计等业务工作；要求相关专业背景，熟悉法律法规，能够独立完成材料撰写与业务办理。',
  ],
  事业编: [
    '从事教学、科研或专业技术工作；要求相关专业学历学位，具备岗位所需的专业能力，有课题或实习经历者优先。',
    '负责公共卫生、规划设计或检验检测等专业技术工作；要求相关专业背景，熟悉行业规范，具备良好的服务意识。',
  ],
  部队文职: [
    '从事教学科研、医疗卫生或工程技术保障工作；要求符合军队文职人员招考条件，政治素质过硬，专业能力扎实。',
    '负责装备技术保障、翻译或新闻宣传等工作；要求相关专业背景，能够适应部队管理要求，具备较强的执行力。',
  ],
}

const LOCATIONS = ['西安', '深圳', '北京', '杭州', '上海', '成都', '武汉', '南京', '广州', '重庆']

interface PoolItem {
  category: Category
  companyName: string
  jobTitle: string
  channel: string
  jdText: string
  salaryRange: string
  location: string
  tags: string
}

interface ProfileSeed {
  email: string
  name: string
  education: string
  major: string
  graduateYear: number
  resumeText: string
  weights: Record<Category, number>
  owner: Category
}

interface Profile extends ProfileSeed {
  targetCount: number
}

interface HistoryItem {
  status: AppStatus
  time: string
  note: string
}

const BASE_PROFILES: ProfileSeed[] = [
  {
    email: 'demo@example.com',
    name: '演示用户',
    education: '本科',
    major: '计算机科学与技术',
    graduateYear: 2027,
    resumeText:
      '某高校 计算机科学与技术 本科，2027 届。\n熟悉 Java、TypeScript，掌握 Spring Boot、React 与 MySQL。\n校园项目：基于 Next.js 的校园二手交易平台，负责后端接口与商品搜索模块，使用 Redis 缓存热点数据，接口平均响应从 320ms 降至 90ms。\n实习经历：某互联网公司后端开发实习生，参与订单服务重构，补充单元测试覆盖率至 70%。',
    weights: { 私企: 0.36, 国企: 0.18, 央企: 0.14, 公务员: 0.12, 事业编: 0.1, 部队文职: 0.1 },
    owner: '私企',
  },
  {
    email: 'user01@example.com',
    name: '演示用户 01',
    education: '本科',
    major: '电气工程及其自动化',
    graduateYear: 2026,
    resumeText: '某高校 电气工程及其自动化 本科，2026 届。\n熟悉电力系统分析、继电保护与 PLC，参与校园变电站课程设计。\n希望在电网、能源类国企长期发展。',
    weights: { 私企: 0.15, 国企: 0.35, 央企: 0.35, 公务员: 0.05, 事业编: 0.05, 部队文职: 0.05 },
    owner: '国企',
  },
  {
    email: 'user02@example.com',
    name: '演示用户 02',
    education: '硕士',
    major: '法学',
    graduateYear: 2027,
    resumeText: '某高校 法学 硕士，2027 届。\n通过法律职业资格考试，参与基层治理与行政执法调研，撰写调研报告 3 篇。\n目标岗位为公务员与事业单位法务、司法辅助岗。',
    weights: { 私企: 0.15, 国企: 0.05, 央企: 0.05, 公务员: 0.4, 事业编: 0.3, 部队文职: 0.05 },
    owner: '公务员',
  },
  {
    email: 'user03@example.com',
    name: '演示用户 03',
    education: '本科',
    major: '会计学',
    graduateYear: 2026,
    resumeText: '某高校 会计学 本科，2026 届。\n通过初级会计职称考试，熟悉财务核算、预算管理与税务申报流程。\n实习经历：某国企财务部实习生，参与月度结账与费用审核。',
    weights: { 私企: 0.1, 国企: 0.4, 央企: 0.3, 公务员: 0.1, 事业编: 0.05, 部队文职: 0.05 },
    owner: '国企',
  },
  {
    email: 'user04@example.com',
    name: '演示用户 04',
    education: '本科',
    major: '软件工程',
    graduateYear: 2027,
    resumeText: '某高校 软件工程 本科，2027 届。\n熟悉 Java、Spring Boot、MySQL 与 Redis，完成校园外卖平台订单模块。\n实习经历：某互联网公司后端实习生，参与接口性能优化。',
    weights: { 私企: 0.6, 国企: 0.1, 央企: 0.15, 公务员: 0.05, 事业编: 0.05, 部队文职: 0.05 },
    owner: '私企',
  },
  {
    email: 'user05@example.com',
    name: '演示用户 05',
    education: '硕士',
    major: '临床医学',
    graduateYear: 2027,
    resumeText: '某高校 临床医学 硕士，2027 届。\n完成住院医师规范化培训轮转，参与省级科研课题 1 项。\n目标岗位为三甲医院临床医师与公共卫生机构专业技术岗。',
    weights: { 私企: 0.1, 国企: 0.1, 央企: 0.05, 公务员: 0.15, 事业编: 0.5, 部队文职: 0.1 },
    owner: '事业编',
  },
  {
    email: 'user06@example.com',
    name: '演示用户 06',
    education: '本科',
    major: '机械工程',
    graduateYear: 2026,
    resumeText: '某高校 机械工程 本科，2026 届。\n熟悉 SolidWorks、ANSYS 与机械加工工艺，参与机器人结构设计竞赛。\n希望在装备制造类央企从事研发或工艺工作。',
    weights: { 私企: 0.1, 国企: 0.2, 央企: 0.5, 公务员: 0.05, 事业编: 0.1, 部队文职: 0.05 },
    owner: '央企',
  },
  {
    email: 'user07@example.com',
    name: '演示用户 07',
    education: '本科',
    major: '汉语言文学',
    graduateYear: 2027,
    resumeText: '某高校 汉语言文学 本科，2027 届。\n校报编辑，公开发表新闻稿件 20 余篇，熟悉公文写作与新媒体运营。\n目标岗位为公务员综合管理、宣传与事业单位编辑岗。',
    weights: { 私企: 0.1, 国企: 0.1, 央企: 0.05, 公务员: 0.45, 事业编: 0.25, 部队文职: 0.05 },
    owner: '公务员',
  },
  {
    email: 'user08@example.com',
    name: '演示用户 08',
    education: '硕士',
    major: '电子信息工程',
    graduateYear: 2027,
    resumeText: '某高校 电子信息工程 硕士，2027 届。\n研究方向为信号处理与嵌入式系统，参与国防相关课题 1 项。\n目标岗位为部队文职工程技术岗与军工央企研发岗。',
    weights: { 私企: 0.1, 国企: 0.05, 央企: 0.1, 公务员: 0.1, 事业编: 0.1, 部队文职: 0.55 },
    owner: '部队文职',
  },
  {
    email: 'user09@example.com',
    name: '演示用户 09',
    education: '本科',
    major: '金融学',
    graduateYear: 2026,
    resumeText: '某高校 金融学 本科，2026 届。\n熟悉财务报表分析、估值建模与 Excel 数据处理，参与券商研究所实习。\n求职方向为国企 / 央企财务与投资管理岗。',
    weights: { 私企: 0.25, 国企: 0.25, 央企: 0.25, 公务员: 0.1, 事业编: 0.1, 部队文职: 0.05 },
    owner: '国企',
  },
  {
    email: 'user10@example.com',
    name: '演示用户 10',
    education: '本科',
    major: '土木工程',
    graduateYear: 2027,
    resumeText: '某高校 土木工程 本科，2027 届。\n熟悉 CAD、Revit 与施工组织设计，参与桥梁课程设计。\n希望在建筑类央企从事项目管理或技术工作。',
    weights: { 私企: 0.1, 国企: 0.2, 央企: 0.5, 公务员: 0.05, 事业编: 0.1, 部队文职: 0.05 },
    owner: '央企',
  },
  {
    email: 'user11@example.com',
    name: '演示用户 11',
    education: '硕士',
    major: '公共管理',
    graduateYear: 2027,
    resumeText: '某高校 公共管理 硕士，2027 届。\n参与城市治理与公共服务调研，熟悉政策分析与公文写作。\n目标岗位为事业单位管理岗与公务员综合管理岗。',
    weights: { 私企: 0.1, 国企: 0.1, 央企: 0.05, 公务员: 0.25, 事业编: 0.4, 部队文职: 0.1 },
    owner: '事业编',
  },
]

const STATUS_WEIGHTS: { status: AppStatus; weight: number }[] = [
  { status: '待投递', weight: 0.05 },
  { status: '已投递', weight: 0.44 },
  { status: '笔试', weight: 0.12 },
  { status: '面试中', weight: 0.15 },
  { status: 'Offer', weight: 0.05 },
  { status: '已接受', weight: 0.03 },
  { status: '已拒绝', weight: 0.12 },
  { status: '已放弃', weight: 0.04 },
]

const PUBLIC_NOTES: Record<Category, Record<string, string>> = {
  私企: { 已投递: '网申', 笔试: '笔试通过', 面试中: '面试通过', Offer: '发放录用通知', 已接受: '接受 Offer', 已拒绝: '未通过', 已放弃: '放弃' },
  国企: { 已投递: '网申', 笔试: '笔试通过', 面试中: '面试通过', Offer: '发放录用通知', 已接受: '签约', 已拒绝: '未通过', 已放弃: '放弃' },
  央企: { 已投递: '网申', 笔试: '笔试通过', 面试中: '面试通过', Offer: '发放录用通知', 已接受: '签约', 已拒绝: '未通过', 已放弃: '放弃' },
  公务员: { 已投递: '网上报名', 笔试: '笔试通过', 面试中: '面试通过', Offer: '体检政审通过', 已接受: '公示录用', 已拒绝: '未进入下一环节', 已放弃: '放弃报名' },
  事业编: { 已投递: '网上报名', 笔试: '笔试通过', 面试中: '面试通过', Offer: '体检考察通过', 已接受: '正式聘用', 已拒绝: '未进入下一环节', 已放弃: '放弃报名' },
  部队文职: { 已投递: '网上报名', 笔试: '笔试通过', 面试中: '面试通过', Offer: '体检政审通过', 已接受: '正式录用', 已拒绝: '未进入下一环节', 已放弃: '放弃报名' },
}

function envInt(name: string, fallback: number, min: number, max: number): number {
  const raw = Number(process.env[name] ?? fallback)
  if (!Number.isFinite(raw)) return fallback
  return Math.min(max, Math.max(min, Math.floor(raw)))
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state += 0x6d2b79f5
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

function rngInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1))
}

function pick<T>(list: readonly T[], index: number): T {
  const value = list[index % list.length]
  if (value === undefined) throw new Error('pick: 空列表')
  return value
}

function shuffle<T>(input: T[], rng: () => number): T[] {
  const result = [...input]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = Math.floor(rng() * (index + 1))
    const current = result[index]
    const other = result[target]
    if (current === undefined || other === undefined) continue
    result[index] = other
    result[target] = current
  }
  return result
}

function chunk<T>(items: T[], size: number): T[][] {
  const result: T[][] = []
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size))
  }
  return result
}

function allocateByRatio(total: number, ratios: Record<Category, number>): Record<Category, number> {
  const result = {} as Record<Category, number>
  let assigned = 0
  CATEGORIES.forEach((category) => {
    const count = Math.floor(total * (ratios[category] ?? 0))
    result[category] = count
    assigned += count
  })
  result['私企'] = (result['私企'] ?? 0) + (total - assigned)
  return result
}

function allocateQuotas(total: number, weights: Record<Category, number>, owner: Category): Record<Category, number> {
  const result = {} as Record<Category, number>
  let assigned = 0
  CATEGORIES.forEach((category) => {
    const count = Math.floor(total * (weights[category] ?? 0))
    result[category] = count
    assigned += count
  })
  result[owner] = (result[owner] ?? 0) + (total - assigned)
  return result
}

function buildPool(size: number): PoolItem[] {
  const counts = allocateByRatio(size, CATEGORY_RATIOS)
  const pool: PoolItem[] = []

  CATEGORIES.forEach((category) => {
    const total = counts[category] ?? 0
    const units = UNITS[category]
    const jobs = JOBS[category]
    for (let index = 0; index < total; index += 1) {
      const unit = pick(units, index)
      const job = pick(jobs, Math.floor(index / units.length))
      const channel = pick(CHANNELS[category], index)
      const salaryRange = pick(SALARIES[category], index)
      const jdText = pick(JDS[category], index)
      const location = pick(LOCATIONS, index)
      const extra =
        category === '私企'
          ? index % 3 === 0
            ? '大厂'
            : index % 3 === 1
              ? '成长型'
              : '急招'
          : category === '公务员' || category === '事业编' || category === '部队文职'
            ? '体制内'
            : '稳定'
      pool.push({
        category,
        companyName: unit,
        jobTitle: job,
        channel,
        jdText,
        salaryRange,
        location,
        tags: `${category},${extra}`,
      })
    }
  })

  return pool
}

function groupByCategory(pool: PoolItem[]): Map<Category, PoolItem[]> {
  const grouped = new Map<Category, PoolItem[]>()
  pool.forEach((item) => {
    const list = grouped.get(item.category) ?? []
    list.push(item)
    grouped.set(item.category, list)
  })
  return grouped
}

function buildProfiles(userCount: number, demoCount: number, perUser: number): Profile[] {
  const result: Profile[] = []
  for (let index = 0; index < userCount; index += 1) {
    const base = BASE_PROFILES[index % BASE_PROFILES.length]
    if (!base) continue

    if (index === 0) {
      result.push({ ...base, email: 'demo@example.com', targetCount: demoCount })
      continue
    }

    if (index < BASE_PROFILES.length) {
      const target = Math.min(80, Math.max(70, perUser + (index % 5) - 2))
      result.push({ ...base, targetCount: target })
      continue
    }

    result.push({
      ...base,
      email: `user${index + 1}@example.com`,
      name: `测试用户${index + 1}`,
      targetCount: perUser,
    })
  }
  return result
}

function pickForUser(
  pool: PoolItem[],
  grouped: Map<Category, PoolItem[]>,
  profile: Profile,
  rng: () => number,
): PoolItem[] {
  const quotas = allocateQuotas(profile.targetCount, profile.weights, profile.owner)
  const picked: PoolItem[] = []

  CATEGORIES.forEach((category) => {
    const candidates = grouped.get(category) ?? []
    const want = Math.min(quotas[category] ?? 0, candidates.length)
    picked.push(...shuffle(candidates, rng).slice(0, want))
  })

  if (picked.length < profile.targetCount) {
    const used = new Set(picked.map((item) => `${item.companyName}|${item.jobTitle}`))
    const rest = shuffle(
      pool.filter((item) => !used.has(`${item.companyName}|${item.jobTitle}`)),
      rng,
    )
    picked.push(...rest.slice(0, profile.targetCount - picked.length))
  }

  return shuffle(picked, rng)
}

function pickStatus(rng: () => number): AppStatus {
  const total = STATUS_WEIGHTS.reduce((sum, item) => sum + item.weight, 0)
  let roll = rng() * total
  for (const item of STATUS_WEIGHTS) {
    roll -= item.weight
    if (roll <= 0) return item.status
  }
  return '已投递'
}

function assignStatuses(
  items: PoolItem[],
  rng: () => number,
): { item: PoolItem; status: AppStatus }[] {
  const guaranteed: AppStatus[] = [...APP_STATUS]
  let acceptedCount = 0

  return items.map((item, index) => {
    let status = guaranteed[index] ?? pickStatus(rng)
    if (status === '已接受') {
      if (acceptedCount >= 1) {
        status = 'Offer'
      } else {
        acceptedCount += 1
      }
    }
    return { item, status }
  })
}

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

function transitionNote(category: Category, status: AppStatus, index: number): string {
  if (index === 0) return '创建岗位'
  return PUBLIC_NOTES[category][status] ?? ''
}

function buildTimeline(
  path: AppStatus[],
  createdMs: number,
  updatedMs: number,
  category: Category,
): HistoryItem[] {
  if (path.length === 1) {
    const only = path[0] ?? '待投递'
    return [{ status: only, time: new Date(createdMs).toISOString(), note: '创建岗位' }]
  }
  const step = Math.floor(Math.max(updatedMs - createdMs, path.length) / (path.length - 1))
  return path.map((status, index) => ({
    status,
    time: new Date(createdMs + step * index).toISOString(),
    note: transitionNote(category, status, index),
  }))
}

function futureDay(now: number, dayOffset: number, hour: number): Date {
  const date = new Date(now + dayOffset * DAY)
  date.setHours(hour, 0, 0, 0)
  return date
}

function todayFuture(now: number, minutes: number): Date {
  const date = new Date(now + minutes * 60_000)
  if (date.getDate() !== new Date(now).getDate()) {
    date.setTime(now)
    date.setHours(23, 30, 0, 0)
  }
  return date
}

function buildInterviewsFor(params: {
  userId: string
  applicationId: string
  category: Category
  status: AppStatus
  city: string
  history: HistoryItem[]
  now: number
  rng: () => number
  interviewingRank: number
}): Prisma.InterviewCreateManyInput[] {
  const { userId, applicationId, category, status, city, history, now, rng, interviewingRank } = params
  const list: Prisma.InterviewCreateManyInput[] = []
  const isPublic = category === '公务员' || category === '事业编' || category === '部队文职'
  const format = isPublic ? '线下' : rng() < 0.6 ? '线上' : '线下'
  const location = format === '线上' ? 'https://meeting.tencent.com/abc-defg-hij' : `${city}考试中心`
  const interviewType = isPublic ? 'HR面' : '技术面'

  const push = (
    round: number | null,
    type: string,
    scheduledAt: Date,
    statusValue: string,
    result: string | null,
  ): void => {
    list.push({
      userId,
      applicationId,
      round,
      interviewType: type,
      scheduledAt,
      duration: type === '笔试' ? 90 : 45,
      format,
      location,
      status: statusValue,
      feedback: null,
      result,
    })
  }

  if (status === '面试中') {
    if (interviewingRank < 2) {
      push(1, interviewType, todayFuture(now, interviewingRank === 0 ? 75 : 200), '已确认', null)
    } else {
      push(
        1,
        interviewType,
        futureDay(now, 1 + rngInt(rng, 0, 4), 14),
        rng() < 0.5 ? '待确认' : '已确认',
        null,
      )
    }
  }

  if (status === '笔试') {
    push(null, '笔试', futureDay(now, 1 + rngInt(rng, 0, 2), 10), '待确认', null)
  }

  if (status === 'Offer' || status === '已接受') {
    const interviewingAt = history.find((item) => item.status === '面试中')?.time
    const offerAt = history.find((item) => item.status === 'Offer')?.time
    const start = interviewingAt ? new Date(interviewingAt).getTime() : now - 15 * DAY
    const end = offerAt ? new Date(offerAt).getTime() : now - 5 * DAY
    const span = Math.max(end - start, 2 * DAY)
    push(1, interviewType, new Date(start + span * 0.3), '已完成', '通过')
    push(2, 'HR面', new Date(start + span * 0.7), '已完成', '通过')
  }

  if (status === '已拒绝') {
    const rejectedPath = buildPath('已拒绝', 1)
    if (rejectedPath.includes('面试中')) {
      const interviewingAt = history.find((item) => item.status === '面试中')?.time
      push(
        1,
        interviewType,
        interviewingAt ? new Date(interviewingAt) : new Date(now - rngInt(rng, 4, 12) * DAY),
        '已完成',
        '未通过',
      )
    }
  }

  return list
}

async function main(): Promise<void> {
  const poolSize = envInt('SEED_POOL_SIZE', 500, 100, 1000)
  const perUser = envInt('SEED_PER_USER', 75, 20, 200)
  const userCount = envInt('SEED_USER_COUNT', 12, 1, 50)
  const demoCount = envInt('SEED_DEMO_COUNT', envInt('SEED_COUNT', 83, 20, 200), 20, 200)

  const pool = buildPool(poolSize)
  const grouped = groupByCategory(pool)
  const profiles = buildProfiles(userCount, demoCount, perUser)

  await prisma.prepQuestion.deleteMany()
  await prisma.interview.deleteMany()
  await prisma.application.deleteMany()
  await prisma.user.deleteMany()

  const passwordHash = await bcrypt.hash('123456', 10)
  const now = Date.now()
  const users: { id: string; email: string }[] = []

  for (const profile of profiles) {
    const user = await prisma.user.create({
      data: {
        name: profile.name,
        email: profile.email,
        passwordHash,
        education: profile.education,
        major: profile.major,
        graduateYear: profile.graduateYear,
        resumeText: profile.resumeText,
      },
    })
    users.push({ id: user.id, email: user.email })
  }

  const applications: Prisma.ApplicationCreateManyInput[] = []
  const interviews: Prisma.InterviewCreateManyInput[] = []
  const prepQuestions: Prisma.PrepQuestionCreateManyInput[] = []

  profiles.forEach((profile, userIndex) => {
    const user = users[userIndex]
    if (!user) return

    const rng = mulberry32(20261112 + userIndex * 131)
    const picked = pickForUser(pool, grouped, profile, rng)
    const assignments = assignStatuses(picked, rng)
    let interviewingRank = 0
    let prepCreated = 0

    assignments.forEach(({ item, status }, index) => {
      const applicationId = randomUUID()
      const daysAgo = 1 + rngInt(rng, 0, 120)
      const createdMs = now - (daysAgo + 6) * DAY
      const updatedMs = now - daysAgo * DAY
      const path = buildPath(status, index)
      const history = buildTimeline(path, createdMs, updatedMs, item.category)
      const applied = history.find((record) => record.status === '已投递')

      applications.push({
        id: applicationId,
        userId: user.id,
        companyName: item.companyName,
        jobTitle: item.jobTitle,
        channel: item.channel,
        jdText: item.jdText,
        salaryRange: item.salaryRange,
        location: item.location,
        status,
        statusHistory: JSON.stringify(history),
        tags: item.tags,
        note: index % 7 === 0 ? '重点关注，保持跟进' : null,
        appliedAt: applied ? new Date(applied.time) : null,
        createdAt: new Date(createdMs),
        updatedAt: new Date(updatedMs),
      })

      interviews.push(
        ...buildInterviewsFor({
          userId: user.id,
          applicationId,
          category: item.category,
          status,
          city: item.location,
          history,
          now,
          rng,
          interviewingRank,
        }),
      )

      if (status === '面试中') interviewingRank += 1

      if (
        prepCreated < 2 &&
        (status === '面试中' || status === 'Offer' || status === '已接受')
      ) {
        prepCreated += 1
        prepQuestions.push({
          id: randomUUID(),
          userId: user.id,
          applicationId,
          questions: JSON.stringify(FALLBACK_PREP),
          model: 'seed-fallback',
          generatedAt: new Date(now - (prepCreated + 1) * DAY),
        })
      }
    })
  })

  for (const batch of chunk(applications, 100)) {
    await prisma.application.createMany({ data: batch })
  }
  for (const batch of chunk(interviews, 100)) {
    await prisma.interview.createMany({ data: batch })
  }
  for (const batch of chunk(prepQuestions, 100)) {
    await prisma.prepQuestion.createMany({ data: batch })
  }

  const categoryCount = new Map<Category, number>()
  pool.forEach((item) => {
    categoryCount.set(item.category, (categoryCount.get(item.category) ?? 0) + 1)
  })

  const statusCount = new Map<AppStatus, number>()
  applications.forEach((item) => {
    const status = item.status as AppStatus
    statusCount.set(status, (statusCount.get(status) ?? 0) + 1)
  })

  console.log(`[seed] 数据池 ${pool.length} 条：`)
  CATEGORIES.forEach((category) => {
    console.log(`  ${category}：${categoryCount.get(category) ?? 0}`)
  })
  console.log(`[seed] 账号 ${users.length} 个 / 岗位 ${applications.length} 条 / 面试 ${interviews.length} 场 / 题库 ${prepQuestions.length} 份`)
  console.log('[seed] 各状态岗位数：')
  APP_STATUS.forEach((status) => {
    console.log(`  ${status}：${statusCount.get(status) ?? 0}`)
  })
  console.log('[seed] 账号列表：')
  profiles.forEach((profile, index) => {
    const userApplications = applications.filter((item) => item.userId === users[index]?.id)
    console.log(`  ${profile.email}（${profile.name}）：${userApplications.length} 条`)
  })
  console.log('[seed] 演示账号：demo@example.com / 123456')
}

main()
  .catch((error: unknown) => {
    console.error('[seed] 失败：', error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
  .finally(() => {
    void prisma.$disconnect()
  })