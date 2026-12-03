# 求职罗盘 JobHunter Compass - 前端一键启动脚本
# 用法：双击同目录下的「start-frontend.bat」

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

function Info($msg) { Write-Host $msg -ForegroundColor Cyan }
function Ok($msg) { Write-Host $msg -ForegroundColor Green }
function Warn($msg) { Write-Host $msg -ForegroundColor Yellow }
function Err($msg) { Write-Host $msg -ForegroundColor Red }

function Test-PortInUse($port) {
  $client = New-Object System.Net.Sockets.TcpClient
  try {
    $client.Connect('127.0.0.1', $port)
    return $true
  } catch {
    return $false
  } finally {
    $client.Close()
  }
}

Write-Host ''
Info '=========================================='
Info '   求职罗盘 前端启动器'
Info '=========================================='

# ---------- 1. 检查 Node.js ----------
Info '[1/4] 检查 Node.js ...'
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
  Err '未检测到 Node.js。'
  Err '请先安装 Node.js 20 LTS：https://nodejs.org/zh-cn/download'
  Start-Process 'https://nodejs.org/zh-cn/download'
  Read-Host '安装完成后，关掉本窗口，重新双击「start-frontend.bat」'
  exit 1
}

$nodeVersion = (& node -v).Trim()
$versionParts = ($nodeVersion -replace '^v', '') -split '\.'
$major = [int]$versionParts[0]
$minor = [int]$versionParts[1]
Write-Host "      Node $nodeVersion"

if ($major -lt 18 -or ($major -eq 18 -and $minor -lt 17)) {
  Err "Node 版本过低（需要 18.17 及以上），请安装 Node.js 20 LTS"
  Read-Host '按回车退出'
  exit 1
}
if ($major -ge 21) {
  Warn "      提示：项目锁定 Node 18.17 ~ 20 LTS，当前 $nodeVersion 若启动异常，请换装 Node 20 LTS"
}

if (-not $env:NODE_OPTIONS) {
  $env:NODE_OPTIONS = '--max-old-space-size=4096'
}

# ---------- 2. 准备环境变量 ----------
Info '[2/4] 准备环境变量 .env ...'
if (-not (Test-Path '.env')) {
  if (Test-Path '.env.example') {
    Copy-Item '.env.example' '.env'
    Ok '      已生成 .env（Mock 模式，无需后端与 API Key）'
  } else {
    Warn '      未找到 .env.example，跳过'
  }
} else {
  Ok '      .env 已存在，保持不变'
}

$mockFlag = Select-String -Path '.env' -Pattern 'NEXT_PUBLIC_USE_MOCK' -ErrorAction SilentlyContinue
if ($mockFlag -and $mockFlag.Line -notmatch 'true') {
  Warn '      注意：.env 中 NEXT_PUBLIC_USE_MOCK 不是 true，将走真实后端接口'
}

# ---------- 3. 安装依赖 ----------
Info '[3/4] 检查依赖 ...'
$depsReady = Test-Path 'node_modules\next'
if ($depsReady) {
  Ok '      依赖已就绪，跳过安装'
} else {
  Write-Host '      首次运行需要安装依赖（约 2-5 分钟，取决于网速）...'
  $installed = $false

  $pnpmCmd = Get-Command pnpm.cmd -ErrorAction SilentlyContinue
  if ($pnpmCmd) {
    Write-Host '      使用 pnpm 安装 ...'
    & pnpm.cmd install
    if ($LASTEXITCODE -eq 0) { $installed = $true }
  }

  if (-not $installed) {
    $npmCmd = Get-Command npm.cmd -ErrorAction SilentlyContinue
    if (-not $npmCmd) {
      Err '未找到可用的 npm / pnpm，请重装 Node.js 20 LTS（自带 npm）'
      Read-Host '按回车退出'
      exit 1
    }
    Write-Host '      使用 npm 安装 ...'
    & npm.cmd install --no-audit --no-fund
    if ($LASTEXITCODE -eq 0) {
      $installed = $true
    } else {
      Warn '      官方源安装失败，切换到国内镜像 npmmirror 重试 ...'
      & npm.cmd install --no-audit --no-fund --registry=https://registry.npmmirror.com
      if ($LASTEXITCODE -eq 0) { $installed = $true }
    }
  }

  if (-not $installed) {
    Err '依赖安装失败，请检查网络后重试。'
    Err '也可手动执行：npm install --registry=https://registry.npmmirror.com'
    Read-Host '按回车退出'
    exit 1
  }
  Ok '      依赖安装完成'
}

# ---------- 4. 启动开发服务器 ----------
$port = 3000
while (Test-PortInUse $port) {
  $port = $port + 1
  if ($port -gt 3010) { break }
}

$hostAddr = '127.0.0.1'
$url = "http://${hostAddr}:$port"
$firstLaunch = $true

while ($true) {
  Info "[4/4] 启动开发服务器 ..."
  if (Test-PortInUse $port) {
    $port = $port + 1
    $url = "http://${hostAddr}:$port"
  }

  if ($firstLaunch) {
    # 首次启动：等编译一会后自动打开浏览器（固定用 127.0.0.1，避免 localhost 解析/IPv6 差异）
    $null = Start-Job -ScriptBlock {
      param($target)
      Start-Sleep -Seconds 15
      Start-Process $target
    } -ArgumentList $url
    $firstLaunch = $false
  }

  Write-Host ''
  Ok  "      访问地址：$url"
  Ok  '      演示账号：demo@example.com  密码：123456'
  Write-Host ''
  Err '      >>> 这个窗口是服务器，请勿关闭（关掉窗口服务就停了）<<<'
  Info '      停止服务：Ctrl+C'
  Write-Host ''

  & npm.cmd run dev -- -H $hostAddr -p $port

  Write-Host ''
  Err "      开发服务器已停止（退出码 $LASTEXITCODE），上面的报错就是原因。"
  Warn '      常见原因：窗口被关闭 / 按了 Ctrl+C / 端口被占用 / Node 版本不兼容'
  Warn '      若上面出现红色报错，请把它复制发我。'

  $answer = Read-Host '      按回车重新启动，输入 q 后回车退出'
  if ($answer -eq 'q') { break }
}