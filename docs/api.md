# 求职罗盘 API 契约

> 前端 Mock 层 `src/mocks/handlers.ts` 按本契约实现。
> 统一响应：`{ ok: true, data }` / `{ ok: false, error: { code, message } }`
> 统一鉴权：除 `A1/A2` 外均需 httpOnly Cookie，服务端 `requireUser()` 返回 `userId`。

## 一、端点清单

| # | 方法 | 路径 | 前端用途 | Mock |
| --- | --- | --- | --- | --- |
| A1 | POST | `/api/auth/register` | 注册并自动登录 | ✅ |
| A2 | POST | `/api/auth/login` | 登录 | ✅ |
| A3 | POST | `/api/auth/logout` | 退出 | ✅ |
| A4 | GET | `/api/auth/me` | 当前用户 + 概况 | ✅ |
| A5 | PUT | `/api/auth/me` | 资料 / 简历 | ✅ |
| B1 | GET | `/api/applications` | 列表（q/status/channel/page/pageSize） | ✅ |
| B2 | POST | `/api/applications` | 新增 | ✅ |
| B3 | GET | `/api/applications/[id]` | 详情（含面试 + 最近题库） | ✅ |
| B4 | PUT | `/api/applications/[id]` | 编辑 | ✅ |
| B5 | PATCH | `/api/applications/[id]/status` | 拖拽 / 状态变更 | ✅ |
| B6 | DELETE | `/api/applications/[id]` | 删除（级联） | ✅ |
| B7 | GET | `/api/applications/[id]/prep-questions` | 最近一次 AI 题 | ✅ |
| B8 | POST | `/api/applications/[id]/prep-questions` | 生成并落库 | ✅ |
| C1 | GET | `/api/interviews` | 列表（applicationId / month） | ✅ |
| C2 | POST | `/api/interviews` | 新增 | ✅ |
| C3 | PUT | `/api/interviews/[id]` | 更新 | ✅ |
| C4 | DELETE | `/api/interviews/[id]` | 删除 | ✅ |
| D1 | GET | `/api/dashboard/stats` | 4 卡片 + 倒计时 + 待办 + 分布 | ✅ |
| D2 | GET | `/api/dashboard/todos` | 今日待办（前端暂用 D1 内嵌） | ✅ |
| D3 | GET | `/api/analytics/funnel` | 四级漏斗 | ✅ |
| D4 | GET | `/api/analytics/channels` | 渠道效率（P1） | ⏳ |
| E1 | GET | `/api/export?format=json\|csv` | 导出 | ✅ |
| F1 | POST | `/api/ai/parse-email` | 邮件识别 | ✅ |
| F1.5 | POST | `/api/ai/parse-image` | 截图识别（OCR + 抽取） | ✅ |
| F2 | POST | `/api/ai/generate-questions` | 面试题生成 | ✅ |
| F3 | POST | `/api/ai/company-info` | 公司补全（P1） | ⏳ |

## 二、前端直接依赖的响应结构

### A4 GET /api/auth/me

```ts
{
  user: {
    id, name, email, education, major, graduateYear, resumeText, createdAt, updatedAt
  },
  stats: { totalApplications: number, interviewing: number, offers: number }
}
```

### B1 GET /api/applications

Query：`q` 关键词、`status`（中文状态，支持逗号分隔多状态，如 `Offer,已接受`）、`channel`、`page`、`pageSize`（10/20/50）。

```ts
{
  items: Array<Application & {
    interviewCount: number,
    nextInterviewAt: string | null   // ISO，未来最近一场
  }>,
  total: number,
  page: number,
  pageSize: number
}
```

### B3 GET /api/applications/[id]

```ts
{
  application: Application,
  interviews: Interview[],          // scheduledAt 升序
  prepQuestion: PrepQuestion | null // generatedAt 最新一条
}
```

### B5 PATCH /api/applications/[id]/status

请求：`{ to: AppStatus, note?: string }`

- 非法转移返回 `400 INVALID_STATUS_TRANSITION`，前端 Toast 且看板回滚。
- 首次进入「已投递」时写 `appliedAt`。
- 「已接受」可通过 `to: "Offer"` 取消接受，或通过 `to: "已放弃"` 放弃；取消后才能接受另一个 Offer。
- 「已放弃」可通过 `to: "待投递"` 重新开始；「已拒绝」可通过 `to: "已投递"` 重新投递，或 `to: "待投递"` 重新开始。
- 8 个状态均无终态，任何状态都可以继续变更。
- 回退到历史中出现过的状态时，时间线截断到该状态并更新时间，不重复追加节点。
- 已有其他「已接受」时，再次进入「已接受」返回 `409 ACCEPTED_OFFER_EXISTS`。

### F1 POST /api/ai/parse-email

请求：`{ emailText: string }`（10–5000 字）

```ts
{
  result: {
    type: '面试通知' | '笔试通知' | '拒信' | 'Offer通知' | '无法识别',
    companyName: string | null,
    jobTitle: string | null,
    round: 1 | 2 | 3 | null,
    roundLabel: '一面' | '二面' | '三面' | 'HR面' | '笔试' | null,
    scheduledAt: string | null,
    format: '线上' | '线下' | null,
    location: string | null,
    confidence: number,
    fallback?: boolean
  },
  candidates: Array<{ applicationId, companyName, jobTitle, status }>,
  fallback: boolean
}
```

### F1.5 POST /api/ai/parse-image

请求：`{ imageBase64: string, mimeType: 'image/png' | 'image/jpeg' | 'image/webp', hint?: string }`

- `imageBase64` 不含 `data:` 前缀，长度 100–2,800,000（解码后约 2.1MB）
- `hint` 可选，≤ 60 字，仅用于服务端日志分类，不传给模型
- 前端上传前统一压缩为 JPEG（长边 1600、≤ 1.5MB）

```ts
{
  text: string,               // 截图转写的可编辑文本，可能为空串
  result: ParseEmailResult,   // 与 F1 完全一致
  candidates: Array<{ applicationId, companyName, jobTitle, status }>,
  fallback: boolean,          // 模型超时 / 非 JSON / 校验失败时为 true，text 为空
  model?: string
}
```

- `fallback: true` 不算错误：前端提示改用粘贴文本，保留原图
- 图中无文字或模型返回 `无法识别` 时，前端提示重截或改用文本

### F2 POST /api/ai/generate-questions

请求：`{ applicationId: string }`（JD / 简历由服务端从 DB 读取）

```ts
{
  techQuestions:     Array<{ question, category, difficulty: '简单'|'中等'|'困难', answerGuide }>  // 5
  projectQuestions:  Array<{ question, context, answerGuide }>                                       // 3
  behaviorQuestions: Array<{ question, starHint, answerGuide }>                                      // 2
  pitfalls: string[]   // 3
  prepTip: string
  fallback?: boolean
}
```

### D1 GET /api/dashboard/stats

```ts
{
  total: number,          // 全部岗位（含待投递）
  written: number,        // 当前 status=笔试
  interviewing: number,   // 当前 status=面试中
  offers: number,         // status ∈ {Offer, 已接受}
  statusDistribution: Array<{ status: string, count: number }>  // 8 态
  upcomingInterviews: Array<Interview & { companyName, jobTitle }> // 未来 3 场
  todayInterviews: Array<Interview & { companyName, jobTitle }>    // 今天全部未取消面试，按时间升序
  todos: Array<{                                            // 今天及未来 3 天 + 待确认
    interviewId, applicationId, companyName, jobTitle,
    interviewType, scheduledAt, status
  }>
}
```

### D3 GET /api/analytics/funnel

```ts
{
  total: number,
  written: number,      // 曾到达「笔试」（基于 statusHistory）
  interviewed: number,  // 曾到达「面试中」
  offer: number,        // 曾到达「Offer」（含已接受）
  conversion: { totalToWritten, writtenToInterviewed, interviewedToOffer } // 0–1
}
```

### E1 GET /api/export

- `format=json`：返回 `application/json` 附件。
- `format=csv`：UTF-8 BOM，`Content-Disposition: attachment`，Excel 中文不乱码。

Mock 模式返回 `{ filename, mime, content }`，由 `downloadExport()` 生成 Blob 下载；真实模式直接读取响应流与 `Content-Disposition`。

## 三、错误码（前端处理）

| HTTP | code | 前端表现 |
| --- | --- | --- |
| 400 | `INVALID_BODY` | 表单错误提示 |
| 400 | `INVALID_STATUS_TRANSITION` | Toast + 看板回滚 |
| 401 | `UNAUTHORIZED` | 跳转 `/login` |
| 404 | `NOT_FOUND` | 详情页 ErrorState |
| 409 | `DUPLICATE_EMAIL` | 注册表单提示 |
| 409 | `ACCEPTED_OFFER_EXISTS` | 状态变更弹窗提示「只能接受一个 Offer」 |
| 413 | `IMAGE_TOO_LARGE` | 截图上传区提示压缩或截取局部 |
| 422 | `IMAGE_UNREADABLE` | 提示未识别到文字，建议重截 |
| 429 | `RATE_LIMITED` | 提示识别过于频繁，稍后再试 |
| 503 / 超时 | `NETWORK_ERROR` | 三态 ErrorState + 重试 |

## 四、前端约定

1. 前端**不传 userId**，不做归属过滤，全部由后端从 JWT 取。
2. 所有请求 `credentials: 'include'`、`cache: 'no-store'`。
3. 状态字符串一律中文原样，禁止英文枚举。
4. `statusHistory` 为 JSON 字符串：`[{ status, time, note }]`。
5. 时间跨层传输统一 ISO 8601，展示层用 dayjs。