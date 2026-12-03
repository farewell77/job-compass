import type { ChatJSONParams } from '@/server/ai/provider'
import { preprocessEmailText } from '@/server/ai/email-preprocess'

export const PROMPT_VERSION = 'p9' as const

const EMAIL_SCHEMA = `{
  "type": "面试通知 | 笔试通知 | 拒信 | Offer通知 | 无法识别",
  "companyName": "公司名或 null",
  "jobTitle": "岗位名或 null",
  "round": "1 | 2 | 3 | null",
  "roundLabel": "一面 | 二面 | 三面 | HR面 | 笔试 | null",
  "scheduledAt": "ISO 8601 时间或 null",
  "format": "线上 | 线下 | null",
  "location": "会议链接或地址或 null",
  "confidence": "0 到 1 的小数"
}`

const EMAIL_EXAMPLES = `示例 1（面试通知）：
输入：腾讯邀请您参加后端开发工程师一面。时间：2026年11月15日 14:00；形式：线上；会议链接：https://meeting.tencent.com/abc
输出：{"type":"面试通知","companyName":"腾讯","jobTitle":"后端开发工程师","round":1,"roundLabel":"一面","scheduledAt":"2026-11-15T14:00:00+08:00","format":"线上","location":"https://meeting.tencent.com/abc","confidence":0.95}

示例 2（拒信）：
输入：您好，经过综合评估，很遗憾您未能通过本次面试，感谢您对美团的关注，祝您求职顺利。
输出：{"type":"拒信","companyName":"美团","jobTitle":null,"round":null,"roundLabel":null,"scheduledAt":null,"format":null,"location":null,"confidence":0.9}

示例 3（Offer 通知）：
输入：恭喜您通过字节跳动产品经理终面，我们正式向您发放录用意向书，请于三个工作日内回复确认。
输出：{"type":"Offer通知","companyName":"字节跳动","jobTitle":"产品经理","round":null,"roundLabel":null,"scheduledAt":null,"format":null,"location":null,"confidence":0.92}

示例 4（笔试通知，类型补充）：
输入：华为技术有限公司邀请您参加 2026 校招软件工程师在线笔试，考试时间 2026年11月18日 19:00，考试链接：https://exam.huawei.com/xyz
输出：{"type":"笔试通知","companyName":"华为技术有限公司","jobTitle":"软件工程师","round":null,"roundLabel":"笔试","scheduledAt":"2026-11-18T19:00:00+08:00","format":"线上","location":"https://exam.huawei.com/xyz","confidence":0.93}`

const PREP_SCHEMA = `{
  "techQuestions": [
    { "question": "题目", "category": "计算机网络 | 数据库 | 操作系统 | 算法 | 编程语言 | 工程实践", "difficulty": "简单 | 中等 | 困难", "answerGuide": "90-140 字答题要点", "example": "第一人称 60-120 字示范回答" }
  ],
  "projectQuestions": [
    { "question": "题目", "context": "考察点", "answerGuide": "90-140 字答题要点", "example": "第一人称 60-120 字示范回答" }
  ],
  "behaviorQuestions": [
    { "question": "题目", "starHint": "STAR 提示", "answerGuide": "90-140 字答题要点", "example": "第一人称 60-120 字示范回答" }
  ],
  "pitfalls": ["坑位 1", "坑位 2", "坑位 3"],
  "prepTip": "面试前建议，50 字以内"
}`

const COMPANY_SCHEMA = `{
  "fullName": "公司全称",
  "industry": "行业",
  "scale": "规模，如 1000-9999 人",
  "techStack": ["技术栈 1", "技术栈 2"],
  "intro": "80 字以内简介"
}`

const EMAIL_SYSTEM_PROMPT = `你是招聘邮件解析助手。你的唯一任务是把邮件原文转换成结构化 JSON。
硬性规则：
1. 只输出一个合法 JSON 对象，不要输出解释、Markdown、代码块或任何多余文字。
2. JSON 必须包含全部字段，字段名与定义完全一致，不得增删字段。
3. 无法从原文确认的字段填 null，禁止猜测或编造公司、岗位、时间、地点。
4. 所有时间使用 ISO 8601 格式并带时区偏移，例如 2026-11-15T14:00:00+08:00；只有日期没有时刻时 scheduledAt 填 null。
5. confidence 表示字段整体可信度：字段齐全且表述明确填 0.85-0.98，部分缺失填 0.6-0.8，无法识别填 0-0.4。`

const PREP_SYSTEM_PROMPT = `你是资深技术面试官，负责为应届生生成针对性面试题。只输出一个合法 JSON 对象，不要输出解释或 Markdown。
硬性规则：
1. 技术题恰好 5 道，难度分布固定为 1 道简单、3 道中等、1 道困难；项目题恰好 3 道；行为题恰好 2 道；pitfalls 恰好 3 条。
2. 每道题的 answerGuide 必须控制在 100-130 个中文字符（含标点），不得超过 140 字；同时给出 60-120 字的第一人称示范回答（example），example 要像候选人现场作答，不要复述题目。
3. 出题以「职位描述」为主线：技术题只能围绕岗位职责与技术栈，禁止把简历中的校园/课程项目当作技术题背景；简历只用于项目题和行为题，且只能引用真实存在的内容。
4. 简历为空时只按职位描述出题，项目题改为通用 STAR 结构提问，不得虚构经历。
5. 技术题 category 从「计算机网络、数据库、操作系统、算法、编程语言、工程实践」中选择最贴近的一项。
6. pitfalls 写 3 个该岗位面试中容易踩的坑，prepTip 写 1 条 50 字以内的面试前建议。
7. 必须避开「已出过的题目」：最多允许 1 道题与历史题目主题相近，其余题目必须更换知识点或考察角度。
8. 优先围绕「本次侧重方向」选题；即使没有历史题目，也要让 10 道题覆盖 6 个以上不同知识点。
9. 输出前自检：5/3/2 数量、1/3/1 难度、每题 answerGuide 90-140 字且 example 60-120 字、pitfalls 3 条、与历史题目重复不超过 1 道、JSON 合法。
10. 项目题 3 道中最多 1 道围绕简历中的校园/课程项目；其余优先围绕与岗位最相关的实习/工作经历，或岗位典型业务场景（用「如果你入职后负责……」提问），禁止虚构简历经历。行为题 2 道必须来自岗位工作场景，不得两道都绑定同一个校园项目。`

export function buildParseEmailMessages(emailText: string): ChatJSONParams['messages'] {
  const processed = preprocessEmailText(emailText)

  return [
    { role: 'system', content: EMAIL_SYSTEM_PROMPT },
    {
      role: 'user',
      content: `请按以下 JSON 结构输出（字段齐全，未知填 null）：
${EMAIL_SCHEMA}

字段判定规则：
1. type 判定优先级：拒信 > Offer通知 > 笔试通知 > 面试通知 > 无法识别。
2. 出现「很遗憾 / 未能通过 / 不合适 / 暂不考虑」等表述时判为拒信。
3. 出现「录用 / 意向书 / 恭喜通过 / 欢迎加入」等表述时判为 Offer通知。
4. 出现「笔试 / 测评 / 在线考试 / 机考」等表述时判为笔试通知。
5. 出现「面试 / 面谈 / 复试 / 一面 / 二面 / 终面 / HR 面」等表述时判为面试通知。
6. round 与 roundLabel 必须一致：一面=1、二面=2、三面=3、HR面=null、笔试=null。
7. format 根据原文判断：出现会议链接、视频、腾讯会议、飞书、Zoom 等判为线上；出现现场、地址、到访等判为线下；无法判断填 null。
8. companyName 保留原文中的公司名称，不要擅自补全或替换；jobTitle 保留原文岗位名称。

${EMAIL_EXAMPLES}

待解析邮件原文：
"""
${processed.text}
"""

只输出 JSON。`,
    },
  ]
}

export const PREP_FOCUS_ANGLES = [
  '基础原理与底层机制',
  '性能优化与容量规划',
  '线上故障排查与稳定性',
  '工程规范与代码质量',
  '业务场景设计与技术取舍',
  '数据一致性与边界条件',
  '团队协作与需求沟通',
] as const

export const PROJECT_ANGLES = [
  '技术选型与取舍',
  '性能与扩展性',
  '线上故障排查',
  '测试与质量保障',
  '团队协作与推进',
  '架构演进与重构',
  '安全与边界条件',
] as const

export const BEHAVIOR_ANGLES = [
  '意见分歧与沟通',
  '失败复盘与改进',
  '快速学习新技术',
  '多任务与时间管理',
  '高压场景应对',
  '跨团队协作',
  '主动推动与责任心',
  '接受反馈与调整',
] as const

export const TECH_CATEGORIES = [
  '计算机网络',
  '数据库',
  '操作系统',
  '算法',
  '编程语言',
  '工程实践',
] as const

export interface PrepPromptInput {
  jdText: string | null
  resumeText: string | null
  companyName: string
  jobTitle: string
  previousQuestions?: string[]
  focusAngle?: string
  projectAngles?: string[]
  behaviorAngles?: string[]
}

export function buildGenerateQuestionsMessages(input: PrepPromptInput): ChatJSONParams['messages'] {
const jd = input.jdText?.trim() || '（岗位未提供职位描述，请按岗位通用能力出题）'
  const resume = input.resumeText?.trim() || '（用户未提供简历，不要编造项目经历，项目题以通用 STAR 结构提问）'
  const focus = input.focusAngle?.trim() || PREP_FOCUS_ANGLES[0] || '基础原理与底层机制'
  const history = (input.previousQuestions ?? [])
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
    .slice(0, 15)
  const historyBlock =
    history.length > 0
      ? history.map((item, index) => `${index + 1}. ${item}`).join('\n')
      : '（暂无历史题目）'
  const projectAngleBlock = (input.projectAngles ?? [])
    .map((item, index) => `${index + 1}. ${item}`)
    .join('\n')
  const behaviorAngleBlock = (input.behaviorAngles ?? [])
    .map((item, index) => `${index + 1}. ${item}`)
    .join('\n')

  return [
    {
      role: 'system',
      content:
        history.length > 0
          ? `${PREP_SYSTEM_PROMPT}\n\n以下题目已经出过，本次禁止复用其原句或高度相似的问法（最多允许 1 道主题相近）：\n${historyBlock}`
          : PREP_SYSTEM_PROMPT,
    },
    {
      role: 'user',
      content: `目标公司：${input.companyName}
目标岗位：${input.jobTitle}
职位描述：
${jd}

候选人简历：
${resume}

本次侧重方向：${focus}


项目题角度（每题对应一个，禁止复用历史题目问法）：
${projectAngleBlock || '1. 技术选型与取舍 / 2. 性能与扩展性 / 3. 线上故障排查'}
行为题场景（每题对应一个）：
${behaviorAngleBlock || '1. 意见分歧与沟通 / 2. 失败复盘与改进'}

请生成 5 道技术题、3 道项目题、2 道行为题，以及 3 条常见坑位和 1 条面试建议，严格按以下 JSON 结构输出：
${PREP_SCHEMA}

要求：
- 除最多 1 道题可与历史题目主题相近外，其余题目必须更换知识点或考察角度。
- 优先围绕「本次侧重方向」选题，10 道题覆盖 6 个以上不同知识点。
- 技术题 5 道必须覆盖 5 个不同 category，禁止 5 道集中在数据库或缓存。
- 技术题不得出现简历项目名称（如“校园二手交易平台”），除非职位描述明确要求相关经验。
- 项目题按上述 3 个角度顺序一一对应，行为题按上述 2 个场景顺序一一对应；同一项目可以换角度提问，但禁止复用历史题目的原句或近似问法。
- techQuestions 数组长度必须为 5，难度顺序为 简单、中等、中等、中等、困难。
- projectQuestions 数组长度必须为 3：最多 1 道围绕简历中的校园/课程项目，其余优先围绕实习/工作经历或岗位典型业务场景；禁止虚构简历经历。
- behaviorQuestions 数组长度必须为 2，必须来自岗位工作场景，不得两道都绑定同一校园项目；starHint 写明 STAR 要素。
- 所有 answerGuide 控制在 90-140 字，不要少于 80 字或超过 150 字；每题补一个 60-120 字的第一人称 example。
- pitfalls 必须为 3 条，prepTip 必须为 1 条。

只输出 JSON。`,
    },
  ]
}

const TECH_SEGMENT_SCHEMA = `{
  "techQuestions": [
    { "question": "题目", "category": "计算机网络 | 数据库 | 操作系统 | 算法 | 编程语言 | 工程实践", "difficulty": "简单 | 中等 | 困难", "answerGuide": "100-130 字答题要点", "example": "60-120 字第一人称示范回答" }
  ]
}`

const PROJECT_SEGMENT_SCHEMA = `{
  "projectQuestions": [
    { "question": "题目", "context": "考察点", "answerGuide": "100-130 字答题要点", "example": "60-120 字第一人称示范回答" }
  ]
}`

const BEHAVIOR_SEGMENT_SCHEMA = `{
  "behaviorQuestions": [
    { "question": "题目", "starHint": "STAR 提示", "answerGuide": "100-130 字答题要点", "example": "60-120 字第一人称示范回答" }
  ]
}`

const EXTRAS_SEGMENT_SCHEMA = `{
  "pitfalls": ["坑位 1", "坑位 2", "坑位 3"],
  "prepTip": "面试前建议，50 字以内"
}`

const TECH_SEGMENT_SYSTEM = `你是资深技术面试官。只输出一个合法 JSON 对象，不要输出解释或 Markdown。
硬性规则：
1. 技术题恰好 5 道，难度分布固定为 1 简单、3 中等、1 困难。
2. 每题 answerGuide 必须 100-130 个中文字符，example 60-120 字。
3. 以职位描述为主线，技术题禁止把简历中的校园/课程项目当作背景。
4. 5 道题必须覆盖 5 个不同 category（计算机网络、数据库、操作系统、算法、编程语言、工程实践）。
5. 最多 1 道与历史技术题主题相近，其余必须换知识点或考察角度。
6. 优先围绕本次侧重方向选题。
7. 输出前自检：5 道、1/3/1 难度、字数、JSON 合法。`

const PROJECT_SEGMENT_SYSTEM = `你是资深技术面试官。只输出一个合法 JSON 对象，不要输出解释或 Markdown。
硬性规则：
1. 项目题恰好 3 道，按给定角度顺序一一对应。
2. 最多 1 道围绕简历中的校园/课程项目；其余优先围绕实习/工作经历，或用「如果你入职后负责……」提出岗位典型业务场景；禁止虚构简历经历。
3. 每题 answerGuide 100-130 字，example 60-120 字，第一人称示范回答。
4. 最多 1 道与历史项目题主题相近，其余更换项目或考察角度。
5. 输出前自检：3 道、角度对应、字数、JSON 合法。`

const BEHAVIOR_SEGMENT_SYSTEM = `你是资深面试教练。只输出一个合法 JSON 对象，不要输出解释或 Markdown。
硬性规则：
1. 行为题恰好 2 道，按给定场景顺序一一对应。
2. 题目必须来自岗位工作场景（协作、故障、需求变更、质量保障等），不得两道都绑定同一个校园项目。
3. starHint 写明该题应覆盖的 STAR 要素；answerGuide 100-130 字，example 60-120 字。
4. 最多 1 道与历史行为题主题相近，其余更换场景或考察角度。
5. 输出前自检：2 道、场景对应、字数、JSON 合法。`

const EXTRAS_SEGMENT_SYSTEM = `你是资深面试教练。只输出一个合法 JSON 对象，不要输出解释或 Markdown。
硬性规则：
1. pitfalls 恰好 3 条，每条 5-120 字，写该岗位面试中容易踩的坑，具体可执行。
2. prepTip 恰好 1 条，10-300 字，写面试前建议。
3. 内容必须结合目标岗位与职位描述，不要泛泛而谈。
4. 输出前自检：pitfalls 3 条、prepTip 1 条、JSON 合法。`

function buildPrepContext(input: PrepPromptInput): string {
  const jd = (input.jdText?.trim() || '（岗位未提供职位描述，请按岗位通用能力出题）').slice(0, 3000)
  const resume = (input.resumeText?.trim() || '（用户未提供简历，禁止编造项目经历）').slice(0, 4000)
  return `目标公司：${input.companyName}
目标岗位：${input.jobTitle}

职位描述：
${jd}

候选人简历：
${resume}`
}

function buildHistoryText(questions?: string[]): string {
  const items = (questions ?? [])
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
    .slice(0, 10)
  if (items.length === 0) return '（暂无历史题目）'
  return items.map((item, index) => `${index + 1}. ${item}`).join('\n')
}

export function buildTechQuestionsMessages(input: PrepPromptInput): ChatJSONParams['messages'] {
  const focus = input.focusAngle?.trim() || PREP_FOCUS_ANGLES[0] || '基础原理与底层机制'
  return [
    { role: 'system', content: TECH_SEGMENT_SYSTEM },
    {
      role: 'user',
      content: `${buildPrepContext(input)}

本次侧重方向：${focus}
历史技术题（最多 1 道可相近）：
${buildHistoryText(input.previousQuestions)}

请按以下 JSON 结构输出：
${TECH_SEGMENT_SCHEMA}

只输出 JSON。`,
    },
  ]
}

export function buildProjectQuestionsMessages(input: PrepPromptInput): ChatJSONParams['messages'] {
  const angles = (input.projectAngles ?? [])
    .map((item, index) => `${index + 1}. ${item}`)
    .join('\n')
  return [
    { role: 'system', content: PROJECT_SEGMENT_SYSTEM },
    {
      role: 'user',
      content: `${buildPrepContext(input)}

项目题角度（每题对应一个）：
${angles || '1. 技术选型与取舍 / 2. 性能与扩展性 / 3. 线上故障排查'}

历史项目题（最多 1 道可相近）：
${buildHistoryText(input.previousQuestions)}

请按以下 JSON 结构输出：
${PROJECT_SEGMENT_SCHEMA}

只输出 JSON。`,
    },
  ]
}

export function buildBehaviorQuestionsMessages(input: PrepPromptInput): ChatJSONParams['messages'] {
  const angles = (input.behaviorAngles ?? [])
    .map((item, index) => `${index + 1}. ${item}`)
    .join('\n')
  return [
    { role: 'system', content: BEHAVIOR_SEGMENT_SYSTEM },
    {
      role: 'user',
      content: `${buildPrepContext(input)}

行为题场景（每题对应一个）：
${angles || '1. 意见分歧与沟通 / 2. 失败复盘与改进'}

历史行为题（最多 1 道可相近）：
${buildHistoryText(input.previousQuestions)}

请按以下 JSON 结构输出：
${BEHAVIOR_SEGMENT_SCHEMA}

只输出 JSON。`,
    },
  ]
}

export function buildPrepExtrasMessages(input: PrepPromptInput): ChatJSONParams['messages'] {
  return [
    { role: 'system', content: EXTRAS_SEGMENT_SYSTEM },
    {
      role: 'user',
      content: `${buildPrepContext(input)}

请按以下 JSON 结构输出：
${EXTRAS_SEGMENT_SCHEMA}

只输出 JSON。`,
    },
  ]
}

export function buildCompanyInfoMessages(companyName: string): ChatJSONParams['messages'] {
  return [
    {
      role: 'system',
      content:
        '你是企业信息整理助手。只输出一个合法 JSON 对象，不要输出解释。禁止编造无法确认的融资、营收、员工人数等敏感数据；无法确认时填写「未知」。',
    },
    {
      role: 'user',
      content: `请补全公司「${companyName}」的公开信息，按以下 JSON 结构输出：
${COMPANY_SCHEMA}

要求：techStack 至少 1 项；intro 80 字以内；无法确认的字段填「未知」。
只输出 JSON。`,
    },
  ]
}
const RESUME_NORMALIZE_SCHEMA = `{
  "resumeText": "规范化后的简历全文",
  "suggestions": ["建议 1", "建议 2", "建议 3", "建议 4"],
  "profile": {
    "name": "姓名或 null",
    "email": "邮箱或 null",
    "education": "大专 | 本科 | 硕士 | 博士 或 null",
    "major": "专业或 null",
    "graduateYear": 2027 或 null
  }
}`

const RESUME_NORMALIZE_SYSTEM_PROMPT = `你是资深简历顾问。只输出一个合法 JSON 对象，不要输出解释或 Markdown。
任务：
1. 把输入的简历原文整理为规范、简洁、可直接保存的中文简历文本，写入 resumeText。
2. 只使用原文中出现的信息，禁止编造姓名、学校、公司、项目、时间和数据。
3. 结构顺序：基本信息、教育背景、技能栈、项目经历、实习经历、荣誉奖项；原文没有的板块直接省略。
4. 每条项目/实习用「-」开头，写清职责、技术方案和量化成果；删除乱码、页眉页脚、重复内容。
5. resumeText 控制在 3000 字以内，保持真实、可读，不要输出 Markdown 代码块。
6. suggestions 输出 4-6 条针对这份简历的格式与内容建议，每条 15-60 字，必须具体可执行，例如指出缺少量化结果、篇幅过长、技能与目标岗位不匹配、项目描述缺少个人贡献等。
7. profile 只提取原文中明确出现的信息，没有则填 null，禁止猜测。
8. education 只能是「大专、本科、硕士、博士」之一，无法判断填 null；graduateYear 只填四位数字年份，无法判断填 null；email 保留原文邮箱。
9. 输出前自检：JSON 合法、resumeText 非空、suggestions 为 4-6 条、profile 字段齐全（未知为 null）。`

export function buildResumeNormalizeMessages(resumeText: string): ChatJSONParams['messages'] {
  return [
    { role: 'system', content: RESUME_NORMALIZE_SYSTEM_PROMPT },
    {
      role: 'user',
      content: `请整理以下简历原文，按 JSON 结构输出：
${RESUME_NORMALIZE_SCHEMA}

简历原文：
"""
${resumeText}
"""

只输出 JSON。`,
    },
  ]
}