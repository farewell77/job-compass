import type { BehaviorQuestion, ProjectQuestion, TechQuestion } from '@/types'
import type { CompanyInfo } from '@/server/validators/ai'
import type { ParseEmailResult } from '@/server/validators/ai'

export const FALLBACK_PARSE: ParseEmailResult = {
  type: '无法识别',
  companyName: null,
  jobTitle: null,
  round: null,
  roundLabel: null,
  scheduledAt: null,
  format: null,
  location: null,
  confidence: 0.3,
}

const FALLBACK_TECH: TechQuestion[] = [
  {
    question: '请解释 HTTP 与 HTTPS 的核心差异，TLS 握手大致经历了哪些步骤？',
    category: '计算机网络',
    difficulty: '简单',
    answerGuide:
      'HTTPS 在 HTTP 与 TCP 之间增加了 TLS 层，解决明文传输、身份伪造与内容篡改问题。握手阶段客户端与服务端协商协议版本和密码套件，校验证书链，通过非对称加密交换会话密钥，之后使用对称加密传输数据。可补充证书链校验与 SNI 的作用。',
    example:
      '我会先说明 HTTPS 在 HTTP 与 TCP 之间加了 TLS，解决明文传输、身份伪造和内容篡改；握手时先协商版本与密码套件、校验证书链，再用非对称加密交换会话密钥，之后用对称密钥传输数据。实际配置时我会同时检查证书链完整性和 SNI。',
  },
  {
    question: 'MySQL 索引为什么使用 B+ 树而不是红黑树或哈希表？',
    category: '数据库',
    difficulty: '中等',
    answerGuide:
      'B+ 树层级低、单节点承载更多键，磁盘 IO 次数少；叶子节点用链表串联，范围查询高效。红黑树高度大，随机 IO 多；哈希索引只支持等值查询，无法范围扫描与排序。应结合聚簇索引、回表与最左前缀原则展开。',
    example:
      '我会从磁盘 IO 角度回答：B+ 树层级低、单节点能放更多键，一次 IO 能读更多索引；叶子节点用链表串联，范围查询效率高。红黑树高度大、随机 IO 多，哈希索引只支持等值查询。最后补一句聚簇索引和回表的代价。',
  },
  {
    question: '说说过滤器、拦截器、AOP 的执行顺序与典型使用场景。',
    category: '工程实践',
    difficulty: '中等',
    answerGuide:
      '过滤器属于 Servlet 规范，在请求进入 DispatcherServlet 前生效，适合编码、跨域与日志；拦截器由 Spring MVC 管理，可访问 HandlerMethod，适合鉴权与参数校验；AOP 基于代理，适合事务与埋点。执行顺序为过滤器、拦截器、AOP、控制器。',
    example:
      '我会按请求链路讲：过滤器在 Servlet 层，适合编码、跨域和日志；拦截器由 Spring MVC 管理，能拿到 HandlerMethod，适合鉴权和参数校验；AOP 作用于方法调用前后，适合事务和埋点。顺序是过滤器、拦截器、AOP、控制器。',
  },
  {
    question: 'Redis 缓存穿透、击穿、雪崩分别是什么，如何应对？',
    category: '数据库',
    difficulty: '中等',
    answerGuide:
      '穿透是查询不存在的数据，可用布隆过滤器或空值缓存；击穿是热点 key 过期瞬间大量请求打到数据库，可用互斥锁或逻辑过期；雪崩是大量 key 同时失效，可加随机过期时间、多级缓存与限流降级。回答时说明不同方案的代价。',
    example:
      '穿透是查询不存在的数据，我会用布隆过滤器或空值缓存；击穿是热点 key 过期，用互斥锁或逻辑过期；雪崩是大量 key 同时失效，用随机过期时间、多级缓存和限流降级。最后说明每种方案的代价，比如布隆过滤器的误判率。',
  },
  {
    question: '给定一个无序数组，如何在线性时间内找到第 K 大的元素？',
    category: '算法',
    difficulty: '困难',
    answerGuide:
      '使用快速选择算法，基于快排分区思想，每次只递归包含目标下标的一侧，平均时间复杂度 O(n)，最坏 O(n²)，可随机化基准规避。也可用大小为 K 的小顶堆，时间 O(n log K)，适合数据流场景。需说明边界与重复元素处理。',
    example:
      '我会先讲快速选择：按基准分区，只递归目标所在的一侧，平均 O(n)，随机化基准避免最坏 O(n²)。如果数据是流式的，就用大小为 K 的小顶堆，时间 O(n log K)。最后补充重复元素和边界下标的处理。',
  },
]

const FALLBACK_PROJECT: ProjectQuestion[] = [
  {
    question: '介绍一下你简历中最有挑战的项目，你具体负责哪部分？',
    context: '考察项目真实性与个人贡献边界',
    answerGuide:
      '用 STAR 结构：背景说明业务规模与痛点，任务说明你的职责边界，行动讲关键技术选型与取舍，结果用量化指标收尾。避免把团队成果全部归为己有，明确说出自己写的模块与解决的难点，并补充如果重做会改进的地方，体现真实参与度。',
    example:
      '我会用 STAR 讲：先说项目背景和用户规模，再说我负责的模块边界，然后讲一个具体取舍，比如为什么用 Redis 缓存热点数据，最后用接口耗时从 320ms 降到 90ms 的指标收尾。团队成果会明确区分，不全部归到自己身上。',
  },
  {
    question: '项目中遇到的最大技术难点是什么，最后怎么解决的？',
    context: '考察排错思路与技术深度',
    answerGuide:
      '先描述现象与影响面，再讲定位过程：查看日志与监控、用二分法缩小范围、构造最小复现用例。说明你考虑过哪些候选方案、为什么最终选择它，最后给出修复结果和后续预防措施，例如补充回归测试、增加告警或调整发布流程，体现完整排错闭环。',
    example:
      '我会先描述现象和影响面，再讲定位过程：看日志、加监控、二分排查、复现最小用例；然后对比两三个方案的代价，最后说结果和后续预防，比如补了哪些测试和告警。重点是让面试官看到排查思路。',
  },
  {
    question: '如果让你重新做一次这个项目，你会怎么优化架构？',
    context: '考察反思能力与架构意识',
    answerGuide:
      '从可维护性、性能、可观测性三方面展开。先指出当时的临时方案与遗留问题，再给出渐进式改造路径和每步的验证方式，最后说明改造成本、风险与回滚方案，体现工程判断和取舍能力，而不是简单堆砌技术名词。',
    example:
      '我会从可维护性、性能和可观测性三个角度说：当时哪些是临时方案、哪些地方耦合严重；然后给出渐进式改造路径，并说明每一步的成本和风险。不会一上来就说全部重写，会先做低风险、收益明确的部分。',
  },
]

const FALLBACK_BEHAVIOR: BehaviorQuestion[] = [
  {
    question: '请讲一次你和同学在项目中产生分歧的经历。',
    starHint: 'S 情境 / T 目标 / A 行动 / R 结果',
    answerGuide:
      '说明分歧的具体技术或分工问题，先讲你如何倾听对方理由，再用数据、原型或小规模验证推动决策，而不是靠情绪或职位压人。结果要落到项目按时交付、方案效果提升或关系修复上，并反思下次如何更早对齐预期，体现协作与沟通意识。',
    example:
      '我会讲一次具体的技术分歧，比如缓存方案选型。我先用一个小规模压测数据对比两种方案，再和同学对齐目标和取舍，最后按数据做决定，保证项目按时上线。重点是就事论事，不靠情绪说服对方。',
  },
  {
    question: '你如何安排多个并行任务？举一个真实例子。',
    starHint: '优先级矩阵 + 沟通机制',
    answerGuide:
      '先讲你如何用紧急重要矩阵评估多个并行任务，再说明与老师、队友或用人方对齐预期的方式，例如每日同步进度、提前暴露风险、主动申请资源。结果给出按时完成率、避免的延期或事故，并总结哪些动作最有效，体现时间管理与沟通能力。',
    example:
      '我会先按紧急和重要程度排优先级，把任务拆成可交付的小块；然后和相关方对齐预期，每天同步进度，提前暴露风险；最后用按时完成率和避免的返工来说明效果。如果冲突无法调和，会提前升级而不是拖到最后。',
  },
]

export const FALLBACK_PREP = {
  techQuestions: FALLBACK_TECH,
  projectQuestions: FALLBACK_PROJECT,
  behaviorQuestions: FALLBACK_BEHAVIOR,
  pitfalls: [
    '不要背诵网上面经答案，面试官会追问细节，答不上来反而扣分。',
    '项目描述避免只讲用了什么技术，要讲为什么选它、遇到什么问题。',
    '回答算法题时先讲思路再写代码，边写边说明边界条件。',
  ],
  prepTip:
    '面试前 30 分钟快速过一遍项目架构图和职位描述中的关键词，准备 2 个反问问题，能显著提升面试官对你的印象。',
}

export const FALLBACK_COMPANY_INFO: CompanyInfo = {
  fullName: '未获取到公司信息',
  industry: '未知',
  scale: '未知',
  techStack: ['暂无数据'],
  intro: '模型暂时不可用，请手动补充公司信息。',
}