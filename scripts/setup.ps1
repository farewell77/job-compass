$ErrorActionPreference = 'Stop'

Write-Host '[1/4] 检查 Node.js 版本...' -ForegroundColor Cyan
$nodeVersion = node -v
Write-Host "Node $nodeVersion"
$major = [int](($nodeVersion -replace 'v', '') -split '\.')[0]
if ($major -lt 18) {
  throw "需要 Node 18.17 以上，当前为 $nodeVersion"
}

Write-Host '[2/4] 准备环境变量...' -ForegroundColor Cyan
if (-not (Test-Path '.env')) {
  Copy-Item '.env.example' '.env'
  $secret = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
  (Get-Content '.env' -Raw) -replace 'please-change-me-to-a-32-char-random-string', $secret | Set-Content '.env' -NoNewline
  Write-Host '已从 .env.example 生成 .env，并写入随机 JWT_SECRET'
} else {
  Write-Host '.env 已存在，跳过'
}

Write-Host '[3/4] 安装依赖...' -ForegroundColor Cyan
if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) {
  try {
    corepack enable
    corepack prepare pnpm@9.12.3 --activate
  } catch {
    Write-Host 'corepack 不可用，改用 npm 全局安装 pnpm'
    npm install -g pnpm@9.12.3
  }
}
pnpm install

Write-Host '[4/4] 初始化数据库（generate + migrate + seed）...' -ForegroundColor Cyan
pnpm prisma generate
pnpm prisma migrate deploy
pnpm db:seed

Write-Host ''
Write-Host '安装完成。运行 pnpm dev 启动开发服务器（http://localhost:3000）' -ForegroundColor Green
Write-Host '演示账号：demo@example.com / 123456'
Write-Host '真实 API 模式：.env 中 NEXT_PUBLIC_USE_MOCK="false"'
Write-Host '前端独立 Mock 演示：改为 "true" 后重启'