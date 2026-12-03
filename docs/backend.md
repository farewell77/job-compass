# 求职罗盘后端实现说明

> 本文说明数据模型、鉴权、API、统计与演示数据的实现方式。接口契约见 `docs/api.md`。

---

## 一、交付状态

| 项目 | 状态 |
| --- | --- |
| Prisma schema（4 表，禁 `String[]`/`enum`/`Json`） | ✅ |
| 25 个 Route Handler（P0 23 + P1 2） | ✅ |
| JWT + bcrypt + httpOnly Cookie | ✅ |
| `requireUser()` 归属校验（所有业务查询带 `userId`） | ✅ |
| 8 态状态机 + `statusHistory` 时间线 | ✅ |
| 漏斗/渠道统计（基于 history） | ✅ |
| `prisma/seed.ts`（500 条模板池 + 12 账号，`SEED_*` 可配置） | ✅ |
| `prisma/verify-seed.ts`（内部一致性断言） | ✅ |
| `scripts/setup.ps1` / `setup.sh`（一键安装+迁移+seed） | ✅ |
| AI Provider 抽象 + callAI（15s/重试/zod/兜底） | ✅ 基线已实现 |
| `pnpm lint / typecheck / build / test` | ✅ 全绿 |
| 线上部署（P1） | ⏳ 未做，本地一键可跑 |

---

## 二、目录结构（前后端隔离）

后端专属代码集中在 `src/server/` 与 `prisma/`；`src/app/api/**` 仅是 Next.js 要求的薄路由层。

```
prisma/
├── schema.prisma              # 唯一数据源
├── migrations/                # 已生成的初始迁移
├── seed.ts                    # 500 条模板池 → 12 账号实例，覆盖 6 类单位性质
└── verify-seed.ts             # 4 类一致性断言，失败退出码 1

src/server/                    # ← 后端业务逻辑（与前端 src/lib、src/components 隔离）
├── auth.ts                    # signToken / verifyToken / requireUser / Cookie
├── db.ts                      # Prisma 单例
├── env.ts                     # 环境变量校验、mock 模式判定
├── response.ts                # ok / fail / handleRouteError
├── serialize.ts               # Prisma Date → ISO 字符串，对齐前端 types
├── analytics.ts               # 漏斗 / 渠道效率（纯函数）
├── dashboard.ts               # 4 卡片 / 倒计时 / 今日待办
├── prep.ts                    # 生成题库并落库（B8/F2 共用）
├── validators/                # zod：auth / application / interview / ai
└── ai/
    ├── provider.ts            # deepseek / huawei / mock
    ├── call-ai.ts             # 15s 超时 + 1 次重试 + zod + fallback
    ├── prompts.ts             # AI Prompt 与结构化输出要求
    ├── fallback.ts            # 解析兜底 + 10 道通用题
    ├── email-parser.ts        # 规则解析与岗位匹配（复用 mocks/match 纯函数）
    └── rate-limit.ts          # 每用户每分钟 6 次

src/app/api/                   # 25 个端点（薄路由，仅做鉴权/校验/调用/响应）
```

前端已有的 `src/lib/status.ts` 被后端复用（状态机唯一实现），未修改。

---

## 三、环境与启动

### 3.1 版本（锁定）

- Node.js 20 LTS（`>=18.17 <21`）
- pnpm 9.12.3
- Next.js 14.2.5、Prisma 5.x、zod 3.x、jose 5.x、bcryptjs 2.4.x

### 3.2 一键初始化

```powershell
# Windows
powershell -ExecutionPolicy Bypass -File scripts/setup.ps1
```

```bash
# Linux / macOS / Git Bash
bash scripts/setup.sh
```

脚本会：复制 `.env.example` → `.env`（生成随机 `JWT_SECRET`）→ 安装依赖 → `prisma generate` → `prisma migrate deploy` → `pnpm db:seed`。

### 3.3 手动命令

```bash
pnpm install
pnpm prisma generate
pnpm prisma migrate deploy
pnpm db:seed
pnpm verify:seed
pnpm dev
```

演示账号：`demo@example.com` / `123456`。

### 3.4 环境变量

| 变量 | 说明 |
| --- | --- |
| `DATABASE_URL` | `file:./dev.db`，相对 `prisma/` 目录 |
| `JWT_SECRET` | ≥32 位；缺失或过短时请求直接报错并给出中文提示 |
| `AI_PROVIDER` | `mock` / `deepseek` / `huawei` |
| `DEMO_MODE` | `true` 时 AI 走本地兜底，不发起网络请求 |
| `NEXT_PUBLIC_USE_MOCK` | `true` 走前端 localStorage Mock；`false` 走真实 `/api` |
| `COOKIE_SECURE` | 生产 HTTPS 必须设 `true`；本地 `http://localhost` 保持 `false` |

> `.env.example` 默认使用前端 Mock 模式。切换为真实 API 时，将 `.env` 中的 `NEXT_PUBLIC_USE_MOCK` 设为 `"false"`，并确保数据库 migration 已完成。

---

## 四、25 个端点对齐清单

| # | 方法 | 路径 | 实现文件 | 状态 |
| --- | --- | --- | --- | --- |
| A1 | POST | `/api/auth/register` | `api/auth/register/route.ts` | ✅ |
| A2 | POST | `/api/auth/login` | `api/auth/login/route.ts` | ✅ |
| A3 | POST | `/api/auth/logout` | `api/auth/logout/route.ts` | ✅ |
| A4 | GET | `/api/auth/me` | `api/auth/me/route.ts` | ✅ |
| A5 | PUT | `/api/auth/me` | `api/auth/me/route.ts` | ✅ |
| B1 | GET | `/api/applications` | `api/applications/route.ts` | ✅ |
| B2 | POST | `/api/applications` | `api/applications/route.ts` | ✅ |
| B3 | GET | `/api/applications/[id]` | `api/applications/[id]/route.ts` | ✅ |
| B4 | PUT | `/api/applications/[id]` | `api/applications/[id]/route.ts` | ✅ |
| B5 | PATCH | `/api/applications/[id]/status` | `api/applications/[id]/status/route.ts` | ✅ |
| B6 | DELETE | `/api/applications/[id]` | `api/applications/[id]/route.ts` | ✅ |
| B7 | GET | `/api/applications/[id]/prep-questions` | `.../prep-questions/route.ts` | ✅ |
| B8 | POST | `/api/applications/[id]/prep-questions` | `.../prep-questions/route.ts` | ✅ |
| C1 | GET | `/api/interviews` | `api/interviews/route.ts` | ✅ |
| C2 | POST | `/api/interviews` | `api/interviews/route.ts` | ✅ |
| C3 | PUT | `/api/interviews/[id]` | `api/interviews/[id]/route.ts` | ✅ |
| C4 | DELETE | `/api/interviews/[id]` | `api/interviews/[id]/route.ts` | ✅ |
| D1 | GET | `/api/dashboard/stats` | `api/dashboard/stats/route.ts` | ✅ |
| D2 | GET | `/api/dashboard/todos` | `api/dashboard/todos/route.ts` | ✅ |
| D3 | GET | `/api/analytics/funnel` | `api/analytics/funnel/route.ts` | ✅ |
| D4 | GET | `/api/analytics/channels` | `api/analytics/channels/route.ts` | ✅ P1 |
| E1 | GET | `/api/export?format=json\|csv` | `api/export/route.ts` | ✅ |
| F1 | POST | `/api/ai/parse-email` | `api/ai/parse-email/route.ts` | ✅ |
| F2 | POST | `/api/ai/generate-questions` | `api/ai/generate-questions/route.ts` | ✅ |
| F3 | POST | `/api/ai/company-info` | `api/ai/company-info/route.ts` | ✅ P1 |

统一响应：

```json
{ "ok": true, "data": {} }
{ "ok": false, "error": { "code": "INVALID_BODY", "message": "参数格式错误" } }
```

---

## 五、鉴权与安全

1. 密码 `bcryptjs` cost=10，数据库只存 `passwordHash`。
2. JWT HS256，7 天，`httpOnly` + `SameSite=Lax` + `path=/`。
3. 除 A1/A2/A3 外，所有端点第一行调用 `requireUser()`。
4. 所有业务查询都带 `where: { userId }`，绝不使用前端传入的 `userId`。
5. 不属于当前用户的资源统一返回 `404 NOT_FOUND`，不返回 403，避免探测。
6. AI 端点按用户限流：每分钟 6 次（进程内 Map，单机部署足够）。
7. 错误响应不返回堆栈；日志只打印 `[api] scope: message`。
8. `.env`、`prisma/dev.db` 均在 `.gitignore` 中。

---

## 六、状态机与时间线

- 唯一实现沿用 `src/lib/status.ts`，8 个状态与转移表严格一致。
- B5 校验顺序：鉴权 → zod → 查库带 userId → `canTransition` → 「已接受」唯一性 → `applyStatusTransition` → 更新。
- 非法转移返回 `400 INVALID_STATUS_TRANSITION`，前端 Toast 并回滚看板。
- 「已接受」是唯一性状态：每个账号最多 1 个；若已有其他已接受岗位，再次变更为「已接受」返回 `409 ACCEPTED_OFFER_EXISTS`。seed 生成时也强制每账号恰好 1 个。
- 「已接受」支持取消：`已接受 → Offer` 撤销接受、`已接受 → 已放弃` 放弃；取消后才可接受另一个 Offer。「已接受」不再是终态。
- 首次进入「已投递」且 `appliedAt` 为空时写入当前时间。
- `statusHistory` 为 JSON 字符串 `[{status,time,note}]`。
- 时间线规则：前进到新状态追加一条；回退到历史中出现过的状态时，截断该状态之后的节点并更新时间，避免来回切换堆积重复节点。
- `已放弃 → 待投递`、`已拒绝 → 待投递` 会恢复为待投递，同时清空 `appliedAt`；`已拒绝 → 已投递` 表示重新投递。
- 8 个状态都不再是终态（`isTerminal()` 恒为 `false`），看板所有列均可拖拽。

---

## 七、统计口径

- **首页 4 卡片**：岗位总数（全部）、笔试中（当前 `笔试`）、面试中（当前 `面试中`）、Offer（`Offer` + `已接受`）。
- **今日待办**：今天 0 点到未来第 3 天 24 点内的面试，或未来任意「待确认」面试。
- **漏斗**：`total → 曾到达笔试 → 曾到达面试中 → 曾到达 Offer`，全部基于 `statusHistory`，不是当前状态，因此逐级单调不增。
- **渠道效率（P1）**：各渠道投递数、曾面试数、曾 Offer 数及对应比率。

`pnpm verify:seed` 会独立复核上述口径与数据完整性。

---

## 八、seed 与演示数据

- 500 条模板池：私企 150 / 国企 80 / 央企 70 / 公务员 70 / 事业编 70 / 部队文职 60。
- 12 个账号按画像分层抽样，账号内无重复、账号间允许重复；demo 固定 83 条，其余 70–80 条。
- 单位性质写入 `tags` 第一段（如 `公务员,体制内`），体制内渠道写入 `channel`（如 `国考`、`事业单位统考`），**未新增数据库字段**。
- 每个账号保底覆盖 8 状态、至少 1 个 Offer/已接受、2 场当天面试。
- 每条岗位按状态机合法路径埋 `statusHistory`；体制内流程差异写入 `note`（报名、体检政审、公示录用等）。
- 面试时间动态生成，Offer/已接受的面试落在「面试中 → Offer」区间。
- 每个账号预置 2 份题库。
- 默认规模：907 条岗位 / 535 场面试 / 24 份题库。
- 可配置：`SEED_POOL_SIZE`、`SEED_USER_COUNT`、`SEED_PER_USER`、`SEED_DEMO_COUNT`（兼容 `SEED_COUNT`）。
- `pnpm verify:seed` 断言：
  1. 种子账号数、每个账号岗位数在预期范围；
  2. 各状态计数之和 = 岗位总数，且 8 状态全覆盖；
  3. 每个账号至少 1 个 Offer/已接受、至少 1 场未到期面试；
  4. 所有面试的 `applicationId` 存在且属于同一用户；
  5. 所有 `statusHistory` 均为合法状态转移；
  6. 全局覆盖 6 类单位性质；
  7. demo 漏斗单调、转化率 0–1、首页 4 卡片与数据库一致。

任一失败退出码为 1。

---

## 九、错误码

| HTTP | code | 场景 |
| --- | --- | --- |
| 400 | `INVALID_BODY` | zod 校验失败 |
| 400 | `INVALID_STATUS_TRANSITION` | 非法状态流转 |
| 401 | `UNAUTHORIZED` | 未登录 / 过期 / 密码错误 |
| 404 | `NOT_FOUND` | 资源不存在或不属于当前用户 |
| 409 | `DUPLICATE_EMAIL` | 邮箱已注册 |
| 429 | `RATE_LIMITED` | AI 端点超出每分钟 6 次 |
| 500 | `INTERNAL_ERROR` | 兜底，不返回堆栈 |

---

## 十、与前端 Mock 的一致性策略

- B1–E1 的请求/响应结构逐字段对齐 `src/mocks/handlers.ts`，前端 `NEXT_PUBLIC_USE_MOCK` 一键切换，页面代码零改动。
- F1 的规则解析与岗位匹配直接复用 `src/mocks/match.ts` 的纯函数（`parseEmailText` / `matchCandidates`），保证 mock 与真实模式识别结果同源。
- `src/server/serialize.ts` 把 Prisma 的 `Date` 统一转 ISO 字符串，严格匹配 `src/types/index.ts`。
- 未修改 `src/mocks/**`、`src/components/**`、前端页面与 `src/lib/**`。

---

## 十一、自测记录（2026-11-12）

| 检查项 | 结果 |
| --- | --- |
| `pnpm typecheck` | ✅ 0 error |
| `pnpm lint` | ✅ 0 warning / 0 error |
| `pnpm build` | ✅ 25 个 API 路由全部注册 |
| `pnpm test` | ✅ 6 个文件 / 40 个用例（2026-11-12 后端补齐后） |
| `pnpm db:seed` + `pnpm verify:seed` | ✅ 全部断言通过 |
| 真实 API 冒烟 | ✅ 登录、me、列表、详情、状态机、面试 CRUD、首页、漏斗、导出、AI 三个端点 |
| 越权测试 | ✅ 新用户访问他人岗位返回 404 |
| 非法转移 | ✅ 待投递 → Offer 返回 400 |

---

## 十二、已知限制

1. AI 真实模型链路已实现，但默认 `DEMO_MODE=true` 走本地兜底；`DEEPSEEK_API_KEY` / 华为云 ModelArts 配置由 D 负责填入与验收。
2. 限流为进程内实现，多实例部署时不共享计数（初赛单机足够）。
3. 部署（F18）未做，本地 `pnpm dev` / `pnpm start` 可完整演示。
4. `next start` 下若使用 HTTPS，请设置 `COOKIE_SECURE=true`；本地 HTTP 保持 `false`。