# Markdown 博客一键安装脚本 (Windows PowerShell)
# 支持系统: Windows 10/11, Windows Server 2016+
# 使用方法: 右键 -> 使用 PowerShell 运行

#Requires -Version 5.1

param(
    [switch]$SkipNodeCheck,
    [switch]$UseMirror,
    [switch]$Help
)

# 设置错误处理
$ErrorActionPreference = "Stop"

# 颜色函数
function Write-Info { param($Message) Write-Host "[INFO] " -ForegroundColor Blue -NoNewline; Write-Host $Message }
function Write-Success { param($Message) Write-Host "[SUCCESS] " -ForegroundColor Green -NoNewline; Write-Host $Message }
function Write-Warning { param($Message) Write-Host "[WARNING] " -ForegroundColor Yellow -NoNewline; Write-Host $Message }
function Write-Error { param($Message) Write-Host "[ERROR] " -ForegroundColor Red -NoNewline; Write-Host $Message }

# 显示帮助
if ($Help) {
    Write-Host @"
Markdown 博客安装脚本

使用方法:
  .\install.ps1                 # 正常安装
  .\install.ps1 -UseMirror      # 使用国内镜像
  .\install.ps1 -SkipNodeCheck  # 跳过 Node.js 检查
  .\install.ps1 -Help           # 显示帮助

"@
    exit 0
}

# 获取脚本目录
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $ScriptDir) { $ScriptDir = $PWD.Path }
Set-Location $ScriptDir

Write-Host ""
Write-Host "=========================================="
Write-Host "    Markdown 博客 一键安装脚本"
Write-Host "    (Windows PowerShell)"
Write-Host "=========================================="
Write-Host ""

# 检查管理员权限
$IsAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $IsAdmin) {
    Write-Warning "建议以管理员身份运行以获得最佳体验"
}

# 检测操作系统
$OS = (Get-WmiObject Win32_OperatingSystem).Caption
Write-Info "检测到操作系统: $OS"

# 检查 Node.js
function Test-NodeJS {
    Write-Info "检查 Node.js..."
    try {
        $nodeVersion = (node -v 2>$null).TrimStart('v')
        $majorVersion = [int]($nodeVersion -split '\.')[0]

        if ($majorVersion -lt 18) {
            Write-Warning "Node.js 版本过低 (当前: v$nodeVersion)，需要 18+"
            return $false
        }

        Write-Success "Node.js 已安装: v$nodeVersion"
        return $true
    } catch {
        Write-Warning "Node.js 未安装"
        return $false
    }
}

# 安装 Node.js
function Install-NodeJS {
    Write-Info "正在下载 Node.js..."

    $nodeVersion = "20.11.0"
    $nodeUrl = "https://nodejs.org/dist/v$nodeVersion/node-v$nodeVersion-x64.msi"
    $nodeInstaller = Join-Path $env:TEMP "node-installer.msi"

    try {
        # 下载
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        Invoke-WebRequest -Uri $nodeUrl -OutFile $nodeInstaller -UseBasicParsing

        # 安装
        Write-Info "正在安装 Node.js (静默安装)..."
        Start-Process msiexec.exe -ArgumentList "/i `"$nodeInstaller`" /passive /norestart" -Wait

        # 刷新环境变量
        $env:Path = [System.Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path", "User")

        # 验证安装
        $nodePath = Join-Path $env:ProgramFiles "nodejs"
        if (Test-Path $nodePath) {
            $env:Path = "$nodePath;$env:Path"
        }

        # 再次检查
        if (Test-NodeJS) {
            Write-Success "Node.js 安装完成"
        } else {
            Write-Error "Node.js 安装失败，请手动安装"
            Write-Info "下载地址: https://nodejs.org/"
            exit 1
        }

        # 清理
        Remove-Item $nodeInstaller -Force -ErrorAction SilentlyContinue
    } catch {
        Write-Error "Node.js 安装失败: $_"
        Write-Info "请手动下载并安装: https://nodejs.org/"
        exit 1
    }
}

# 检查 npm
function Test-NPM {
    Write-Info "检查 npm..."
    try {
        $npmVersion = npm -v 2>$null
        Write-Success "npm 已安装: $npmVersion"
        return $true
    } catch {
        Write-Error "npm 未安装"
        return $false
    }
}

# 配置镜像
function Set-NPMMirror {
    if ($UseMirror -or ($null -eq $UseMirror)) {
        $response = Read-Host "是否使用淘宝镜像加速下载? (Y/n)"
        if ($response -ne 'n' -and $response -ne 'N') {
            Write-Info "配置淘宝镜像..."
            npm config set registry https://registry.npmmirror.com
            $script:UseMirror = $true
        }
    }
}

# 安装项目依赖
function Install-Dependencies {
    Write-Info "正在安装项目依赖 (这可能需要几分钟)..."

    npm install 2>&1 | ForEach-Object { Write-Host $_ }

    if ($LASTEXITCODE -ne 0) {
        Write-Error "项目依赖安装失败"
        exit 1
    }

    Write-Success "项目依赖安装完成"
}

# 初始化数据库
function Initialize-Database {
    Write-Info "正在初始化数据库..."

    # 数据库路径已在 prisma/schema.prisma 中配置
    # 数据库文件将创建在 prisma/data.db

    # 生成 Prisma 客户端
    Write-Info "生成 Prisma 客户端..."
    & npx prisma generate 2>&1 | ForEach-Object { Write-Host $_ }

    if ($LASTEXITCODE -ne 0) {
        Write-Error "Prisma 客户端生成失败"
        exit 1
    }

    # 推送数据库结构
    Write-Info "初始化数据库结构..."
    & npx prisma db push 2>&1 | ForEach-Object { Write-Host $_ }

    if ($LASTEXITCODE -ne 0) {
        Write-Error "数据库初始化失败"
        exit 1
    }

    Write-Success "数据库初始化完成"
}

# 构建项目
function Build-Project {
    Write-Info "正在构建项目 (这可能需要几分钟)..."

    npm run build 2>&1 | ForEach-Object { Write-Host $_ }

    if ($LASTEXITCODE -ne 0) {
        Write-Error "项目构建失败"
        exit 1
    }

    Write-Success "项目构建完成"
}

# 创建启动脚本
function New-StartScripts {
    Write-Info "创建启动脚本..."

    # start-server.bat
    $startServer = @"
@echo off
chcp 65001 >nul
cd /d "%~dp0"

:: 检查是否已构建
if not exist ".next\standalone" (
    echo 项目未构建，正在构建...
    call npm run build
)

:: 启动服务器
echo 正在启动 Markdown 博客...
set NODE_ENV=production
node .next\standalone\server.js
"@
    Set-Content -Path (Join-Path $ScriptDir "start-server.bat") -Value $startServer -Encoding ASCII

    # start-dev.bat
    $startDev = @"
@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在启动开发服务器...
npm run dev
pause
"@
    Set-Content -Path (Join-Path $ScriptDir "start-dev.bat") -Value $startDev -Encoding ASCII

    # start-server.ps1
    $startServerPs = @"
# Markdown 博客启动脚本
`$ScriptDir = Split-Path -Parent `$MyInvocation.MyCommand.Path
Set-Location `$ScriptDir

if (-not (Test-Path ".next\standalone")) {
    Write-Host "项目未构建，正在构建..." -ForegroundColor Yellow
    npm run build
}

Write-Host "正在启动 Markdown 博客..." -ForegroundColor Green
`$env:NODE_ENV = "production"
node .next\standalone\server.js
"@
    Set-Content -Path (Join-Path $ScriptDir "start-server.ps1") -Value $startServerPs

    Write-Success "启动脚本创建完成"
}

# 创建服务安装脚本
function New-ServiceScript {
    Write-Info "创建 Windows 服务安装脚本..."

    $serviceScript = @"
# Markdown 博客 Windows 服务安装脚本
# 需要以管理员身份运行

#Requires -RunAsAdministrator

`$ScriptDir = Split-Path -Parent `$MyInvocation.MyCommand.Path
Set-Location `$ScriptDir

# 检查 NSSM
`$nssmPath = Join-Path `$ScriptDir "nssm.exe"
if (-not (Test-Path `$nssmPath)) {
    Write-Host "正在下载 NSSM..." -ForegroundColor Yellow

    `$nssmUrl = "https://nssm.cc/release/nssm-2.24.zip"
    `$zipPath = Join-Path `$env:TEMP "nssm.zip"

    Invoke-WebRequest -Uri `$nssmUrl -OutFile `$zipPath -UseBasicParsing
    Expand-Archive -Path `$zipPath -DestinationPath (Join-Path `$env:TEMP "nssm") -Force

    Copy-Item (Join-Path `$env:TEMP "nssm\nssm-2.24\win64\nssm.exe") `$nssmPath -Force
    Remove-Item `$zipPath -Force
}

# 安装服务
Write-Host "正在安装服务..." -ForegroundColor Yellow
`$serverPath = Join-Path `$ScriptDir ".next\standalone\server.js"

& `$nssmPath install MarkdownBlog node "`$serverPath"
& `$nssmPath set MarkdownBlog AppDirectory "`$ScriptDir"
& `$nssmPath set MarkdownBlog AppEnvironmentExtra NODE_ENV=production
& `$nssmPath set MarkdownBlog DisplayName "Markdown Blog"
& `$nssmPath set MarkdownBlog Description "Markdown 博客服务"
& `$nssmPath set MarkdownBlog Start SERVICE_AUTO_START

Write-Host "服务安装完成!" -ForegroundColor Green
Write-Host "启动服务: Start-Service MarkdownBlog"
Write-Host "停止服务: Stop-Service MarkdownBlog"
Write-Host "删除服务: sc delete MarkdownBlog"
"@
    Set-Content -Path (Join-Path $ScriptDir "install-service.ps1") -Value $serviceScript

    # 也创建 bat 版本
    $serviceBat = @"
@echo off
chcp 65001 >nul
powershell -ExecutionPolicy Bypass -File "%~dp0install-service.ps1"
pause
"@
    Set-Content -Path (Join-Path $ScriptDir "install-service.bat") -Value $serviceBat -Encoding ASCII

    Write-Success "Windows 服务安装脚本创建完成"
}

# 创建卸载脚本
function New-UninstallScript {
    Write-Info "创建卸载脚本..."

    $uninstallScript = @"
# Markdown 博客卸载脚本

`$ScriptDir = Split-Path -Parent `$MyInvocation.MyCommand.Path
Set-Location `$ScriptDir

Write-Host "=========================================="
Write-Host "    Markdown 博客 卸载程序"
Write-Host "=========================================="
Write-Host ""

`$confirm = Read-Host "确定要卸载 Markdown 博客吗? (y/n)"
if (`$confirm -ne 'y' -and `$confirm -ne 'Y') {
    Write-Host "已取消卸载"
    exit 0
}

Write-Host "正在清理..."

# 停止并删除服务
`$nssmPath = Join-Path `$ScriptDir "nssm.exe"
if (Test-Path `$nssmPath) {
    & `$nssmPath stop MarkdownBlog 2>`$null
    & `$nssmPath remove MarkdownBlog confirm 2>`$null
}

# 删除文件
`$foldersToRemove = @("node_modules", ".next")
foreach (`$folder in `$foldersToRemove) {
    `$path = Join-Path `$ScriptDir `$folder
    if (Test-Path `$path) {
        Remove-Item `$path -Recurse -Force
    }
}

`$filesToRemove = @("package-lock.json", "bun.lock", "data.db", "dev.log", "server.log")
foreach (`$file in `$filesToRemove) {
    `$path = Join-Path `$ScriptDir `$file
    if (Test-Path `$path) {
        Remove-Item `$path -Force
    }
}

Write-Host "卸载完成!" -ForegroundColor Green
"@
    Set-Content -Path (Join-Path $ScriptDir "uninstall.ps1") -Value $uninstallScript

    # bat 版本
    $uninstallBat = @"
@echo off
chcp 65001 >nul
powershell -ExecutionPolicy Bypass -File "%~dp0uninstall.ps1"
pause
"@
    Set-Content -Path (Join-Path $ScriptDir "uninstall.bat") -Value $uninstallBat -Encoding ASCII

    Write-Success "卸载脚本创建完成"
}

# 显示完成信息
function Show-Complete {
    Write-Host ""
    Write-Host "=========================================="
    Write-Host "   Markdown 博客安装完成!" -ForegroundColor Green
    Write-Host "=========================================="
    Write-Host ""
    Write-Host "项目目录: $ScriptDir"
    Write-Host ""
    Write-Host "启动方式:" -ForegroundColor Cyan
    Write-Host "  开发模式: .\start-dev.bat"
    Write-Host "  生产模式: .\start-server.bat"
    Write-Host "  PowerShell: .\start-server.ps1"
    Write-Host ""
    Write-Host "默认管理员账户:" -ForegroundColor Cyan
    Write-Host "  用户名: admin"
    Write-Host "  密码: admin"
    Write-Host ""
    Write-Host "访问地址:" -ForegroundColor Cyan
    Write-Host "  http://localhost:3000"
    Write-Host ""
    Write-Host "其他脚本:" -ForegroundColor Cyan
    Write-Host "  安装为服务: .\install-service.bat (需管理员权限)"
    Write-Host "  卸载程序: .\uninstall.bat"
    Write-Host ""
    Write-Host "=========================================="
}

# 主流程
try {
    if (-not $SkipNodeCheck) {
        if (-not (Test-NodeJS)) {
            Install-NodeJS
        }
    }

    if (-not (Test-NPM)) {
        Write-Error "npm 未安装，请检查 Node.js 安装"
        exit 1
    }

    Set-NPMMirror
    Install-Dependencies
    Initialize-Database
    Build-Project
    New-StartScripts
    New-ServiceScript
    New-UninstallScript
    Show-Complete

} catch {
    Write-Error "安装失败: $_"
    Write-Host $_.ScriptStackTrace
    exit 1
}

Write-Host ""
Write-Host "按任意键退出..."
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
