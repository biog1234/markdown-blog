@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

:: Markdown 博客打包脚本 (Windows)
:: 生成可部署的安装包
:: 自动递增版本号，保留旧版本包

title 打包 Markdown 博客

echo ==========================================
echo    Markdown 博客 打包工具
echo ==========================================
echo.

:: 获取脚本目录
set "SCRIPT_DIR=%~dp0"
cd /d "%SCRIPT_DIR%"

:: 读取当前版本号
for /f "tokens=2 delims=:" %%a in ('findstr /c:"\"version\"" package.json') do (
    set OLD_VERSION=%%a
    set OLD_VERSION=!OLD_VERSION:"=!
    set OLD_VERSION=!OLD_VERSION:,=!
    set OLD_VERSION=!OLD_VERSION: =!
    goto :got_version
)
:got_version

:: 解析版本号并递增
for /f "tokens=1,2,3 delims=." %%a in ("%OLD_VERSION%") do (
    set MAJOR=%%a
    set MINOR=%%b
    set PATCH=%%c
)

:: 递增 patch 版本号
set /a PATCH=%PATCH%+1
if %PATCH% geq 100 (
    set PATCH=0
    set /a MINOR=%MINOR%+1
)
if %MINOR% geq 100 (
    set MINOR=0
    set /a MAJOR=%MAJOR%+1
)

set "NEW_VERSION=%MAJOR%.%MINOR%.%PATCH%"

echo 版本升级: %OLD_VERSION% -^> %NEW_VERSION%

:: 更新 package.json 中的版本号
powershell -Command "(Get-Content 'package.json') -replace '\"version\": \"[^\"]*\"', '\"version\": \"%NEW_VERSION%\"' | Set-Content 'package.json'"
echo [SUCCESS] package.json 版本号已更新

set "PACKAGE_NAME=markdown-blog-v%NEW_VERSION%"
set "DIST_DIR=%SCRIPT_DIR%dist"

echo 包名: %PACKAGE_NAME%
echo.

:: 创建 dist 目录（不删除旧的）
if not exist "%DIST_DIR%" mkdir "%DIST_DIR%"

:: 删除同版本名的旧文件（如果存在）
if exist "%DIST_DIR%\%PACKAGE_NAME%.zip" del /f /q "%DIST_DIR%\%PACKAGE_NAME%.zip"
echo [INFO] 已清理同版本旧文件（如果存在）

:: 创建临时目录
set "TEMP_DIR=%TEMP%\markdown-blog-build-%RANDOM%"
set "PACKAGE_DIR=%TEMP_DIR%\%PACKAGE_NAME%"
mkdir "%PACKAGE_DIR%"

echo [INFO] 复制项目文件...

:: 复制文件
if exist "package.json" copy "package.json" "%PACKAGE_DIR%\" >nul
if exist "package-lock.json" copy "package-lock.json" "%PACKAGE_DIR%\" >nul
if exist "next.config.ts" copy "next.config.ts" "%PACKAGE_DIR%\" >nul
if exist "tsconfig.json" copy "tsconfig.json" "%PACKAGE_DIR%\" >nul
if exist "postcss.config.mjs" copy "postcss.config.mjs" "%PACKAGE_DIR%\" >nul
if exist "tailwind.config.ts" copy "tailwind.config.ts" "%PACKAGE_DIR%\" >nul
if exist "components.json" copy "components.json" "%PACKAGE_DIR%\" >nul
if exist "install.sh" copy "install.sh" "%PACKAGE_DIR%\" >nul
if exist "install.bat" copy "install.bat" "%PACKAGE_DIR%\" >nul
if exist "install.ps1" copy "install.ps1" "%PACKAGE_DIR%\" >nul
if exist "INSTALL.md" copy "INSTALL.md" "%PACKAGE_DIR%\" >nul

:: 复制目录
if exist "prisma" xcopy "prisma" "%PACKAGE_DIR%\prisma" /E /I /Q >nul
if exist "public" xcopy "public" "%PACKAGE_DIR%\public" /E /I /Q >nul
if exist "src" xcopy "src" "%PACKAGE_DIR%\src" /E /I /Q >nul

:: 创建 .env.example
echo DATABASE_URL="file:./data.db" > "%PACKAGE_DIR%\.env.example"

:: 创建 README.md
(
echo # Markdown 博客
echo.
echo 一个支持 Markdown 和 MathJax 数学公式的现代博客系统。
echo.
echo ## 快速开始
echo.
echo ### Windows
echo 双击运行 `install.bat` 或右键 `install.ps1` 使用 PowerShell 运行。
echo.
echo ### Linux/macOS
echo ```bash
echo chmod +x install.sh
echo ./install.sh
echo ```
echo.
echo ### 手动安装
echo ```bash
echo npm install
echo cp .env.example .env
echo npx prisma generate
echo npx prisma db push
echo npm run build
echo npm run start
echo ```
echo.
echo ## 默认账户
echo - 用户名: admin
echo - 密码: admin
echo.
echo ## 详细文档
echo 请查看 INSTALL.md 获取详细安装说明。
) > "%PACKAGE_DIR%\README.md"

:: 创建启动脚本
echo [INFO] 创建启动脚本...

:: start-dev.bat
(
echo @echo off
echo chcp 65001 ^>nul
echo cd /d "%%~dp0"
echo echo 正在启动开发服务器...
echo npm run dev
echo pause
) > "%PACKAGE_DIR%\start-dev.bat"

:: start-server.bat
(
echo @echo off
echo chcp 65001 ^>nul
echo cd /d "%%~dp0"
echo.
echo if not exist ".next\standalone" ^(
echo     echo 项目未构建，正在构建...
echo     call npm run build
echo ^)
echo.
echo echo 正在启动 Markdown 博客...
echo set NODE_ENV=production
echo node .next\standalone\server.js
) > "%PACKAGE_DIR%\start-server.bat"

:: 创建 ZIP 包
echo [INFO] 创建 ZIP 压缩包...

set "ZIP_FILE=%DIST_DIR%\%PACKAGE_NAME%.zip"

:: 使用 PowerShell 创建 ZIP（包含包名目录）
powershell -Command "Compress-Archive -Path '%TEMP_DIR%\%PACKAGE_NAME%' -DestinationPath '%ZIP_FILE%' -CompressionLevel Optimal"

if exist "%ZIP_FILE%" (
    echo [SUCCESS] 已创建: %ZIP_FILE%

    :: 获取文件大小
    for %%F in ("%ZIP_FILE%") do set SIZE=%%~zF
    set /a SIZE_MB=!SIZE! / 1048576
    echo 文件大小: !SIZE_MB! MB
) else (
    echo [ERROR] 创建 ZIP 包失败
)

:: 清理临时目录
rmdir /s /q "%TEMP_DIR%"

echo.
echo ==========================================
echo    打包完成!
echo ==========================================
echo.
echo 输出目录: %DIST_DIR%
echo 新版本: v%NEW_VERSION%
echo.
echo dist 目录中的所有版本:
dir /b "%DIST_DIR%"
echo.
pause
