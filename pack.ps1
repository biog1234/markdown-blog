$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $ScriptDir) { $ScriptDir = $PWD.Path }
Set-Location $ScriptDir

# Get version
$PackageJson = Get-Content "package.json" | ConvertFrom-Json
$Version = $PackageJson.version
$PackageName = "markdown-blog-v$Version"
$DistDir = Join-Path $ScriptDir "dist"
$TempDir = Join-Path $env:TEMP "mb-build-$(Get-Random)"
$PackageDir = Join-Path $TempDir $PackageName

Write-Host "=========================================="
Write-Host "  Markdown Blog Package Builder"
Write-Host "=========================================="
Write-Host ""
Write-Host "Version: $Version"
Write-Host "Package: $PackageName"
Write-Host ""

# Clean
Write-Host "[INFO] Cleaning..."
if (Test-Path $DistDir) { Remove-Item $DistDir -Recurse -Force }
New-Item -ItemType Directory -Path $DistDir -Force | Out-Null
New-Item -ItemType Directory -Path $PackageDir -Force | Out-Null

# Copy files
Write-Host "[INFO] Copying files..."
$files = @(
    "package.json",
    "package-lock.json",
    "next.config.ts",
    "tsconfig.json",
    "postcss.config.mjs",
    "tailwind.config.ts",
    "components.json",
    "install.sh",
    "install.bat",
    "install.ps1",
    "fix-permissions.sh",
    "check-db.sh",
    "INSTALL.md"
)

foreach ($f in $files) {
    $src = Join-Path $ScriptDir $f
    if (Test-Path $src) {
        Copy-Item $src $PackageDir
        Write-Host "  - $f"
    }
}

# Copy directories
$dirs = @("prisma", "public", "src")
foreach ($d in $dirs) {
    $src = Join-Path $ScriptDir $d
    if (Test-Path $src) {
        Copy-Item $src (Join-Path $PackageDir $d) -Recurse
        Write-Host "  - $d/"
    }
}

# Create .env.example (for future use)
Write-Host "[INFO] Creating .env.example..."
Set-Content (Join-Path $PackageDir ".env.example") @'
# Markdown Blog 环境变量配置
# 数据库路径已在 prisma/schema.prisma 中配置

# 如果需要自定义配置，可以在这里添加
'@

# Create README
Write-Host "[INFO] Creating README..."
$ReadmeContent = @"
# Markdown Blog

Version: $Version

A modern blog system with Markdown and MathJax support.

## Quick Start

### Windows
Double-click ``install.bat`` or right-click ``install.ps1`` -> Run with PowerShell

### Linux/macOS
``````bash
chmod +x install.sh
./install.sh
``````

### Manual Installation
``````bash
npm install
cp .env.example .env
npx prisma generate
npx prisma db push
npm run build
npm run start
``````

## Default Account
- Username: admin
- Password: admin

## Documentation
See INSTALL.md for detailed instructions.
"@
Set-Content (Join-Path $PackageDir "README.md") $ReadmeContent

# Create start scripts
Write-Host "[INFO] Creating start scripts..."

# start-dev.bat
$StartDev = @"
@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Starting development server...
npm run dev
pause
"@
Set-Content (Join-Path $PackageDir "start-dev.bat") $StartDev

# start-server.bat
$StartServer = @"
@echo off
chcp 65001 >nul
cd /d "%~dp0"

if not exist ".next\standalone" (
    echo Building project...
    call npm run build
)

:: Ensure uploads directory exists
if not exist "public\uploads" mkdir public\uploads

:: Sync uploads to standalone (copy approach for Windows)
if not exist ".next\standalone\public\uploads" mkdir .next\standalone\public\uploads
xcopy /Y /Q "public\uploads\*" ".next\standalone\public\uploads\" >nul 2>&1

echo Starting Markdown Blog...
set NODE_ENV=production
node .next\standalone\server.js
"@
Set-Content (Join-Path $PackageDir "start-server.bat") $StartServer

# start-server.sh
$StartServerSh = @"
#!/bin/bash
cd "$(dirname "$0")"

if [ ! -d ".next/standalone" ]; then
    echo "Building project..."
    npm run build
fi

# Ensure uploads directory exists in both locations
mkdir -p public/uploads
mkdir -p .next/standalone/public/uploads

# Sync uploads to standalone directory
cp -rn public/uploads/* .next/standalone/public/uploads/ 2>/dev/null || true

# Create symlink for uploads (so new uploads are immediately available)
rm -rf .next/standalone/public/uploads 2>/dev/null || true
ln -sf "\$PWD/public/uploads" .next/standalone/public/uploads

echo "Starting Markdown Blog..."
NODE_ENV=production node .next/standalone/server.js
"@
Set-Content (Join-Path $PackageDir "start-server.sh") $StartServerSh

# Create ZIP
Write-Host "[INFO] Creating ZIP archive..."
$ZipFile = Join-Path $DistDir "$PackageName.zip"

# Compress the parent directory so zip contains a top-level folder
$ParentDir = Split-Path $PackageDir -Parent
$FolderName = Split-Path $PackageDir -Leaf
Compress-Archive -Path "$ParentDir\$FolderName" -DestinationPath $ZipFile -CompressionLevel Optimal

# Cleanup
Remove-Item $TempDir -Recurse -Force

# Show result
$Size = [math]::Round((Get-Item $ZipFile).Length / 1MB, 2)

Write-Host ""
Write-Host "=========================================="
Write-Host "  Build Complete!"
Write-Host "=========================================="
Write-Host ""
Write-Host "Output: $ZipFile"
Write-Host "Size: $Size MB"
Write-Host ""
Write-Host "Contents:"
Get-ChildItem $DistDir | ForEach-Object { Write-Host "  - $($_.Name)" }
Write-Host ""
