# 求职罗盘 JobHunter Compass

面向求职者的智能求职管理工具：统一管理多渠道投递与面试进度，通过 AI 辅助识别招聘邮件、解析简历，并根据岗位信息生成针对性面试题。

本项目使用 Next.js App Router 实现前后端，支持浏览器 Mock 独立演示和 Prisma/SQLite 真实 API 两种模式。

## 技术栈

| 层 | 技术 |
| --- | --- |
| 框架 | Next.js 14.2.5，App Router |
| 运行时 | Node.js 20 LTS，要求 `>=18.17 <21` |
| 语言 | TypeScript 5.5+，strict |
| UI | React 18、Ant Design 5 |
| 数据库 | SQLite + Prisma 5 |
| 认证 | JWT httpOnly Cookie，jose + bcryptjs |
| AI | Provider 抽象，支持 Mock、DeepSeek、Qwen |
| 图表 | ECharts + echarts-for-react |
| 拖拽 | dnd-kit |
| 校验与测试 | zod + Vitest |
| 包管理 | pnpm 9.12.3 |

## 主要功能

| 模块 | 路由 | 说明 |
| --- | --- | --- |
| 登录 / 注册 | `/login`、`/register` | 演示登录与用户注册 |
| 首页总览 | `/` | 投递统计、倒计时、待办和状态分布 |
| 岗位列表 | `/applications` | 搜索、筛选、分页和投递记录管理 |
| 岗位详情 | `/applications/[id]` | 岗位信息、状态时间线、面试和 AI 入口 |
| 投递看板 | `/kanban` | 八状态拖拽、乐观更新和非法转移回弹 |
| 面试日历 | `/calendar` | 月视图、类型配色和面试编辑 |
| 面试列表 | `/interviews` | 面试增删改、结果和复盘笔记 |
| 邮件识别 | `/ai-email` | 邮件分类、岗位匹配和确认写入 |
| AI 备战 | `/ai-prep/[id]` | 面试题生成、答题要点和兜底结果 |
| 数据分析 | `/analytics` | 投递漏斗、渠道效率和月度趋势 |
| 个人中心 | `/profile` | 资料、简历和 JSON/CSV 数据导出 |

## 快速开始（Windows cmd）

在本目录执行：

```cmd
powershell -ExecutionPolicy Bypass -File scripts\setup.ps1
pnpm dev
```

初始化脚本会完成：

1. 从 `.env.example` 生成 `.env`，并写入随机 `JWT_SECRET`。
2. 安装 pnpm 依赖。
3. 生成 Prisma Client、执行 migration 并写入演示数据。

打开 <http://localhost:3000>，使用演示账号登录：

```text
账号：demo@example.com
密码：123456
```

演示数据中的用户、学校和求职记录均为虚构内容；邮箱使用保留示例域名 `example.com`，不对应真实个人。

也可以手动执行：

```cmd
corepack enable
corepack prepare pnpm@9.12.3 --activate
pnpm install
copy .env.example .env
pnpm prisma generate
pnpm prisma migrate deploy
pnpm db:seed
pnpm dev
```

手动复制 `.env` 后，真实 API 模式前必须将 `JWT_SECRET` 替换为独立随机值；不要提交 `.env`。

## Mock 与真实 API 模式

| 模式 | `.env` 配置 | 数据位置 | 适用场景 |
| --- | --- | --- | --- |
| 前端 Mock | `NEXT_PUBLIC_USE_MOCK="true"` | 浏览器 `localStorage` | 独立演示、前端开发、无 AI Key 运行 |
| 真实 API | `NEXT_PUBLIC_USE_MOCK="false"` | SQLite `prisma/dev.db` | 完整功能、前后端联调 |

修改后需要重启开发服务器。`.env.example` 默认开启 Mock 模式，AI Provider 默认为 `mock`，无需真实密钥即可体验基础流程。

## 环境变量

常用配置如下，完整示例见 [`.env.example`](.env.example)：

| 变量 | 用途 |
| --- | --- |
| `DATABASE_URL` | Prisma SQLite 连接地址 |
| `JWT_SECRET` | JWT 签名密钥，真实模式下必须安全配置 |
| `NEXT_PUBLIC_USE_MOCK` | 前端 Mock 开关 |
| `COOKIE_SECURE` | HTTPS 生产环境设为 `true`，本地 HTTP 保持 `false` |
| `AI_PROVIDER` | `mock`、`deepseek` 或 `qwen` |
| `DEMO_MODE` | AI 调用失败或无真实模型配置时使用演示兜底 |
| `DEEPSEEK_API_KEY` | DeepSeek 服务端密钥，可选 |
| `QWEN_API_KEY` | Qwen 服务端密钥，可选 |
| `VISION_ENABLED` | 服务端截图识别开关 |
| `NEXT_PUBLIC_VISION_ENABLED` | 前端截图识别入口显隐 |

所有 AI Key 只能放在服务端变量中，不得写入带 `NEXT_PUBLIC_` 前缀的变量。更多说明见 [`docs/ai-setup.md`](docs/ai-setup.md)。

## 目录结构

```text
├── prisma/
│   ├── schema.prisma          # 数据模型
│   ├── migrations/            # 数据库迁移，应提交
│   ├── seed.ts                # 可重复生成的演示数据
│   └── verify-seed.ts         # 数据一致性检查
├── src/
│   ├── app/
│   │   ├── (auth)/            # 登录与注册
│   │   ├── (main)/            # 业务页面
│   │   └── api/               # Route Handler API
│   ├── components/            # UI 与业务组件
│   ├── hooks/                 # 前端 hooks
│   ├── lib/                   # API Client、状态机和共享工具
│   ├── mocks/                 # 与接口契约同构的 Mock 层
│   ├── server/                # 数据库、鉴权和 AI 服务端逻辑
│   └── types/                 # 共享类型
├── tests/                     # Vitest 单元测试
├── scripts/                   # Windows 与 Unix 初始化脚本
└── docs/                      # API、后端、AI 和交接文档
```

## 验证命令

```cmd
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm verify:seed
```

提交代码前至少应通过 `lint`、`typecheck`、`test` 和 `build`。数据库演示数据发生变化时，再执行 `verify:seed`。

## 文档导航

| 文档 | 内容 |
| --- | --- |
| [`docs/api.md`](docs/api.md) | API 契约与响应结构 |
| [`docs/backend.md`](docs/backend.md) | 数据模型、鉴权和后端实现 |
| [`docs/ai-setup.md`](docs/ai-setup.md) | AI Provider 与环境配置 |

## 常见问题

### 页面一直跳转登录页

检查 `.env` 中的 Mock 配置；Mock 模式需要浏览器允许 `localStorage`。重置演示数据后需要重新登录。

### 登录后刷新掉线

本地 HTTP 环境应保持 `COOKIE_SECURE="false"`；只有生产 HTTPS 环境才设为 `true`。

### AI 页面展示通用题库

通常是真实模型未配置、请求超时或返回格式校验失败。可检查 Provider 和 Key，或使用 `DEMO_MODE=true` 进行本地演示。

### 端口 3000 被占用

```cmd
pnpm exec next dev -p 3001
```

## 安全与隐私

- `.env`、本地数据库、真实简历和个人联系方式不得提交。
- 演示账号与演示密码仅用于本地体验，不能用于生产环境。
- 真实 API 模式必须设置独立随机 `JWT_SECRET`，并妥善保护 AI Key。
- AI 生成内容仅供求职准备参考，重要信息需要人工核实。
