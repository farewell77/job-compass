#!/usr/bin/env bash
set -euo pipefail

echo "[1/4] 检查 Node.js 版本..."
NODE_VERSION="$(node -v)"
echo "Node ${NODE_VERSION}"
MAJOR="$(echo "${NODE_VERSION}" | sed 's/v//' | cut -d. -f1)"
if [ "${MAJOR}" -lt 18 ]; then
  echo "需要 Node 18.17 以上，当前为 ${NODE_VERSION}" >&2
  exit 1
fi

echo "[2/4] 准备环境变量..."
if [ ! -f .env ]; then
  cp .env.example .env
  node -e "const fs=require('fs');const crypto=require('crypto');const p='.env';const next=fs.readFileSync(p,'utf8').replace('please-change-me-to-a-32-char-random-string',crypto.randomBytes(32).toString('hex'));fs.writeFileSync(p,next)"
  echo "已从 .env.example 生成 .env，并写入随机 JWT_SECRET"
else
  echo ".env 已存在，跳过"
fi

echo "[3/4] 安装依赖..."
if ! command -v pnpm >/dev/null 2>&1; then
  if corepack enable >/dev/null 2>&1 && corepack prepare pnpm@9.12.3 --activate >/dev/null 2>&1; then
    echo "已通过 corepack 启用 pnpm"
  else
    echo "corepack 不可用，使用 npm 全局安装 pnpm"
    npm install -g pnpm@9.12.3
  fi
fi
pnpm install

echo "[4/4] 初始化数据库（generate + migrate + seed）..."
pnpm prisma generate
pnpm prisma migrate deploy
pnpm db:seed

echo ""
echo "安装完成。运行 pnpm dev 启动开发服务器（http://localhost:3000）"
echo "演示账号：demo@example.com / 123456"
echo "真实 API 模式：.env 中 NEXT_PUBLIC_USE_MOCK=\"false\""
echo "前端独立 Mock 演示：改为 \"true\" 后重启"