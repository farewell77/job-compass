# AI 配置说明

本文说明 AI Provider、环境变量和本地兜底模式。真实密钥只能保存在本机 `.env` 或部署平台的私密环境变量中。

## 基础准备

首次运行先完成依赖安装、数据库 migration 和演示数据初始化。Windows cmd 可直接执行：

```cmd
powershell -ExecutionPolicy Bypass -File scripts\setup.ps1
```

其他环境可参考 `scripts/setup.sh`。之后复制环境变量模板并填写自己的配置：

```bash
cp .env.example .env
```

Windows cmd 使用：

```cmd
copy .env.example .env
```

## Provider 配置

### DeepSeek

```env
AI_PROVIDER="deepseek"
DEMO_MODE="false"
DEEPSEEK_API_KEY="your_deepseek_api_key"
DEEPSEEK_BASE_URL="https://api.deepseek.com"
DEEPSEEK_MODEL="deepseek-flash"
```

### Qwen

```env
AI_PROVIDER="qwen"
DEMO_MODE="false"
QWEN_API_KEY="your_dashscope_api_key"
QWEN_BASE_URL="https://dashscope.aliyuncs.com/compatible-mode/v1"
QWEN_TEXT_MODEL="qwen3.8-flash"
QWEN_VL_MODEL="qwen3.8-flash"
```

Qwen Provider 会关闭 thinking，以降低面试题生成耗时。截图识别还需要设置：

```env
VISION_ENABLED="true"
NEXT_PUBLIC_VISION_ENABLED="true"
```

### 无密钥本地演示

```env
AI_PROVIDER="mock"
DEMO_MODE="true"
```

此模式使用本地规则与兜底数据，不会调用真实模型，也不需要 API Key。

## 启动

```cmd
pnpm dev
```

如果本机 pnpm 未全局启用，可使用 Node.js 20 自带的 Corepack：

```cmd
corepack enable
corepack prepare pnpm@9.12.3 --activate
pnpm dev
```

## AI 能力

- 邮件识别：`POST /api/ai/parse-email`
- 截图识别：`POST /api/ai/parse-image`
- 简历解析：`POST /api/ai/parse-resume`、`POST /api/ai/parse-resume-pdf`
- 面试题生成：`POST /api/ai/generate-questions`
- 公司信息补全：`POST /api/ai/company-info`
- 面试题包含技术、项目和行为题，并带示范回答
- AI 请求具有超时、限流、结构化校验和失败兜底

## 安全要求

- 不提交 `.env`、本地数据库或任何真实密钥。
- `.env.example` 只能包含空值和明确的占位符。
- AI Key 不得写入 `NEXT_PUBLIC_` 变量、前端代码、测试或文档。
- 测试邮件、简历和截图必须使用虚构数据，不得包含真实姓名、电话、证件号或私人链接。
- 密钥一旦泄露，应立即在对应服务平台轮换。
- 修改 Provider 或环境变量后，需要重启开发服务器。
