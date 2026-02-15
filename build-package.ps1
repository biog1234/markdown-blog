# Markdown Blog Package Script (Windows PowerShell)
# Auto increment version, keep old versions

param(
    [string]$OutputDir = "dist"
)

$ErrorActionPreference = "Stop"

function Write-Info { param($Message) Write-Host "[INFO] " -ForegroundColor Blue -NoNewline; Write-Host $Message }
function Write-Success { param($Message) Write-Host "[SUCCESS] " -ForegroundColor Green -NoNewline; Write-Host $Message }

function Increment-Version {
    param([string]$Version)
    $parts = $Version.Split(".")
    $major = [int]$parts[0]
    $minor = [int]$parts[1]
    $patch = [int]$parts[2]
    $patch++
    if ($patch -ge 100) {
        $patch = 0
        $minor++
    }
    if ($minor -ge 100) {
        $minor = 0
        $major++
    }
    return "$major.$minor.$patch"
}

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $ScriptDir) { $ScriptDir = $PWD.Path }
Set-Location $ScriptDir

$PackageJsonPath = Join-Path $ScriptDir "package.json"

# Read version using Node.js
$OldVersion = node -p "require(process.argv[1]).version" "$PackageJsonPath"

$NewVersion = Increment-Version -Version $OldVersion

Write-Host "Version upgrade: $OldVersion -> $NewVersion" -ForegroundColor Cyan

# Use Node.js to update version (avoids BOM)
node -e "const fs=require('fs'); const path=process.argv[1]; const pkg=JSON.parse(fs.readFileSync(path,'utf8')); pkg.version=process.argv[2]; fs.writeFileSync(path, JSON.stringify(pkg, null, 2) + '\n');" "$PackageJsonPath" "$NewVersion"
Write-Success "package.json version updated"

$PackageName = "markdown-blog-v$NewVersion"
$DistDir = Join-Path $ScriptDir $OutputDir

Write-Info "Package name: $PackageName"

if (-not (Test-Path $DistDir)) {
    New-Item -ItemType Directory -Path $DistDir -Force | Out-Null
}

$OldZipPath = Join-Path $DistDir "$PackageName.zip"
if (Test-Path $OldZipPath) {
    Remove-Item $OldZipPath -Force
    Write-Info "Cleaned old version file"
}

$TempDir = Join-Path $env:TEMP "markdown-blog-build-$(Get-Random)"
$PackageDir = Join-Path $TempDir $PackageName
New-Item -ItemType Directory -Path $PackageDir -Force | Out-Null

$IncludeFiles = @(
    "package.json",
    "package-lock.json",
    "next.config.ts",
    "tsconfig.json",
    "postcss.config.mjs",
    "tailwind.config.ts",
    "components.json",
    "prisma",
    "public",
    "src",
    "install.sh",
    "install.bat",
    "install.ps1",
    "INSTALL.md"
)

Write-Info "Copying project files..."

foreach ($item in $IncludeFiles) {
    $sourcePath = Join-Path $ScriptDir $item
    if (Test-Path $sourcePath) {
        $destPath = Join-Path $PackageDir $item
        if (Test-Path $sourcePath -PathType Container) {
            Copy-Item $sourcePath $destPath -Recurse
        } else {
            Copy-Item $sourcePath $destPath
        }
    }
}

$EnvExample = Join-Path $PackageDir ".env.example"
# Use echo to avoid BOM
cmd /c "echo DATABASE_URL="file:./data.db" > `"$EnvExample`""

# Fix build script for release package
$PackageJsonPathInPackage = Join-Path $PackageDir "package.json"
$BuildScript = 'next build && SERVER_DIR=$(find .next/standalone -name "server.js" -not -path "*/node_modules/*" -exec dirname {} \; | head -1) && mkdir -p "$SERVER_DIR/.next/static" && cp -r .next/static/* "$SERVER_DIR/.next/static/" && cp -r public "$SERVER_DIR/"'
node -e "const fs=require('fs'); const path=process.argv[1]; const pkg=JSON.parse(fs.readFileSync(path,'utf8')); pkg.scripts.build=process.argv[2]; fs.writeFileSync(path, JSON.stringify(pkg, null, 2) + '\n');" "$PackageJsonPathInPackage" "$BuildScript"
Write-Info "Fixed build script for release"

Write-Info "Creating ZIP archive..."
$ZipPath = Join-Path $DistDir "$PackageName.zip"

# 使用 Compress-Archive 创建包含包名目录的 ZIP
Compress-Archive -Path $PackageDir -DestinationPath $ZipPath -CompressionLevel Optimal

Write-Success "Created: $ZipPath"

Remove-Item $TempDir -Recurse -Force

$FileSize = (Get-Item $ZipPath).Length
$FileSizeMB = [math]::Round($FileSize / 1MB, 2)

Write-Success "Package completed!"
Write-Host ""
Write-Host "Output directory: $DistDir"
Write-Host "New version: v$NewVersion"
Write-Host "File: $PackageName.zip ($FileSizeMB MB)"
Write-Host ""
Write-Host "All versions in dist:"
Get-ChildItem $DistDir | Format-Table Name, @{Name="Size(MB)";Expression={[math]::Round($_.Length/1MB, 2)}}, LastWriteTime
