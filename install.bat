@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion

:: Markdown 博客一键安装脚本 (Windows)
:: 支持系统: Windows 10/11, Windows Server 2016+

title Markdown 博客安装程序

:: 颜色定义 (Windows 10+)
for /F %%a in ('echo prompt $E^| cmd') do set "ESC=%%a"
set "RED=!ESC![91m"
set "GREEN=!ESC![92m"
set "YELLOW=!ESC![93m"
set "BLUE=!ESC![94m"
set "NC=!ESC![0m"

:: 获取脚本所在目录
set "SCRIPT_DIR=%~dp0"
cd /d "%SCRIPT_DIR%"

:: 打印函数
:print_info
echo %BLUE%[INFO]%NC% %~1
goto :eof

:print_success
echo %GREEN%[SUCCESS]%NC% %~1
goto :eof

:print_warning
echo %YELLOW%[WARNING]%NC% %~1
goto :eof

:print_error
echo %RED%[ERROR]%NC% %~1
goto :eof

:: 检查管理员权限
:check_admin
net session >nul 2>&1
if %errorLevel% neq 0 (
    call :print_warning "建议以管理员身份运行以获得最佳体验"
    set "IS_ADMIN=false"
) else (
    set "IS_ADMIN=true"
)
goto :eof

:: 检测操作系统
:detect_os
ver | findstr /i "10\." >nul
if %errorLevel% equ 0 (
    set "OS=Windows 10/11"
    goto :eof
)
ver | findstr /i "6\." >nul
if %errorLevel% equ 0 (
    set "OS=Windows Server 2016+"
    goto :eof
)
set "OS=Windows"
goto :eof

:: 检查 Node.js
:check_nodejs
call :print_info "检查 Node.js..."
where node >nul 2>&1
if %errorLevel% neq 0 (
    call :print_warning "Node.js 未安装"
    goto :install_nodejs
)

:: 检查版本
for /f "tokens=*" %%i in ('node -v') do set NODE_VERSION=%%i
set NODE_VERSION=%NODE_VERSION:~1,2%
if %NODE_VERSION% lss 18 (
    call :print_warning "Node.js 版本过低，需要 18+"
    goto :install_nodejs
)

for /f "tokens=*" %%i in ('node -v') do call :print_success "Node.js 已安装: %%i"
goto :eof

:install_nodejs
call :print_info "正在下载 Node.js 安装程序..."

:: 使用 PowerShell 下载
set "NODE_URL=https://nodejs.org/dist/v20.11.0/node-v20.11.0-x64.msi"
set "NODE_INSTALLER=%TEMP%\node-installer.msi"

powershell -Command "& { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri '%NODE_URL%' -OutFile '%NODE_INSTALLER%' }"

if not exist "%NODE_INSTALLER%" (
    call :print_error "Node.js 下载失败"
    call :print_info "请手动下载并安装: https://nodejs.org/"
    pause
    exit /b 1
)

call :print_info "正在安装 Node.js (请按照安装向导操作)..."
start /wait msiexec /i "%NODE_INSTALLER%" /passive /norestart

:: 刷新环境变量
call :refresh_env

:: 再次检查
where node >nul 2>&1
if %errorLevel% neq 0 (
    call :print_error "Node.js 安装失败"
    pause
    exit /b 1
)

call :print_success "Node.js 安装完成"
del "%NODE_INSTALLER%" >nul 2>&1
goto :eof

:: 刷新环境变量
:refresh_env
call :print_info "刷新环境变量..."
for /f "tokens=2*" %%a in ('reg query "HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment" /v Path 2^>nul') do set "SYS_PATH=%%b"
for /f "tokens=2*" %%a in ('reg query "HKCU\Environment" /v Path 2^>nul') do set "USER_PATH=%%b"
set "PATH=%SYS_PATH%;%USER_PATH%"
goto :eof

:: 检查 npm
:check_npm
call :print_info "检查 npm..."
where npm >nul 2>&1
if %errorLevel% neq 0 (
    call :print_error "npm 未安装"
    pause
    exit /b 1
)
for /f "tokens=*" %%i in ('npm -v') do call :print_success "npm 已安装: %%i"
goto :eof

:: 安装项目依赖
:install_dependencies
call :print_info "正在安装项目依赖..."

:: 检查是否使用国内镜像
set /p USE_MIRROR="是否使用淘宝镜像加速下载? (y/n): "
if /i "%USE_MIRROR%"=="y" (
    call :print_info "配置淘宝镜像..."
    npm config set registry https://registry.npmmirror.com
)

npm install
if %errorLevel% neq 0 (
    call :print_error "项目依赖安装失败"
    pause
    exit /b 1
)

call :print_success "项目依赖安装完成"
goto :eof

:: 初始化数据库
:init_database
call :print_info "正在初始化数据库..."

:: 数据库路径已在 prisma/schema.prisma 中配置
:: 数据库文件将创建在 prisma/data.db

:: 生成 Prisma 客户端
call npx prisma generate
if %errorLevel% neq 0 (
    call :print_error "Prisma 客户端生成失败"
    pause
    exit /b 1
)

:: 推送数据库结构
call npx prisma db push
if %errorLevel% neq 0 (
    call :print_error "数据库初始化失败"
    pause
    exit /b 1
)

call :print_success "数据库初始化完成"
goto :eof

:: 构建项目
:build_project
call :print_info "正在构建项目 (这可能需要几分钟)..."
call npm run build
if %errorLevel% neq 0 (
    call :print_error "项目构建失败"
    pause
    exit /b 1
)
call :print_success "项目构建完成"
goto :eof

:: 创建启动脚本
:create_start_script
call :print_info "创建启动脚本..."

:: 创建 start-server.bat
(
echo @echo off
echo chcp 65001 ^>nul
echo cd /d "%%~dp0"
echo.
echo :: 检查是否已构建
echo if not exist ".next\standalone" (
echo     echo 项目未构建，正在构建...
echo     call npm run build
echo ^)
echo.
echo :: 启动服务器
echo echo 正在启动 Markdown 博客...
echo set NODE_ENV=production
echo node .next\standalone\server.js
) > start-server.bat

:: 创建 start-dev.bat
(
echo @echo off
echo chcp 65001 ^>nul
echo cd /d "%%~dp0"
echo echo 正在启动开发服务器...
echo npm run dev
echo pause
) > start-dev.bat

call :print_success "启动脚本创建完成"
goto :eof

:: 创建 Windows 服务
:create_service
call :print_info "创建 Windows 服务..."

:: 创建服务安装脚本
(
echo @echo off
echo chcp 65001 ^>nul
echo.
echo :: 检查管理员权限
echo net session ^>nul 2^>&1
echo if %%errorLevel%% neq 0 ^(
echo     echo 请以管理员身份运行此脚本!
echo     pause
echo     exit /b 1
echo ^)
echo.
echo :: 设置变量
echo set "APP_DIR=%%~dp0"
echo set "SERVICE_NAME=MarkdownBlog"
echo.
echo :: 使用 NSSM (Non-Sucking Service Manager)
echo where nssm ^>nul 2^>&1
echo if %%errorLevel%% neq 0 ^(
echo     echo 正在下载 NSSM...
echo     powershell -Command "Invoke-WebRequest -Uri 'https://nssm.cc/release/nssm-2.24.zip' -OutFile '%%TEMP%%\nssm.zip'"
echo     powershell -Command "Expand-Archive -Path '%%TEMP%%\nssm.zip' -DestinationPath '%%TEMP%%\nssm' -Force"
echo     copy "%%TEMP%%\nssm\nssm-2.24\win64\nssm.exe" "%%APP_DIR%%" ^>nul
echo ^)
echo.
echo :: 安装服务
echo echo 正在安装服务...
echo nssm install %%SERVICE_NAME%% node "%%APP_DIR%%.next\standalone\server.js"
echo nssm set %%SERVICE_NAME%% AppDirectory "%%APP_DIR%%"
echo nssm set %%SERVICE_NAME%% AppEnvironmentExtra NODE_ENV=production
echo nssm set %%SERVICE_NAME%% DisplayName "Markdown Blog"
echo nssm set %%SERVICE_NAME%% Description "Markdown 博客服务"
echo nssm set %%SERVICE_NAME%% Start SERVICE_AUTO_START
echo.
echo echo 服务安装完成!
echo echo 启动服务: nssm start %%SERVICE_NAME%%
echo echo 停止服务: nssm stop %%SERVICE_NAME%%
echo echo 删除服务: nssm remove %%SERVICE_NAME%% confirm
echo pause
) > install-service.bat

call :print_success "Windows 服务安装脚本创建完成: install-service.bat"
goto :eof

:: 创建卸载脚本
:create_uninstall_script
call :print_info "创建卸载脚本..."

(
echo @echo off
echo chcp 65001 ^>nul
echo.
echo echo ==========================================
echo echo     Markdown 博客 卸载程序
echo echo ==========================================
echo echo.
echo.
echo set /p CONFIRM="确定要卸载 Markdown 博客吗? (y/n): "
echo if /i not "%%CONFIRM%%"=="y" ^(
echo     echo 已取消卸载
echo     pause
echo     exit /b 0
echo ^)
echo.
echo echo 正在清理...
echo.
echo :: 停止并删除服务
echo if exist "nssm.exe" ^(
echo     nssm stop MarkdownBlog ^>nul 2^>&1
echo     nssm remove MarkdownBlog confirm ^>nul 2^>&1
echo ^)
echo.
echo :: 删除文件
echo rmdir /s /q node_modules ^>nul 2^>&1
echo rmdir /s /q .next ^>nul 2^>&1
echo del /q package-lock.json ^>nul 2^>&1
echo del /q data.db ^>nul 2^>&1
echo del /q dev.log ^>nul 2^>&1
echo del /q server.log ^>nul 2^>&1
echo.
echo echo 卸载完成!
echo pause
) > uninstall.bat

call :print_success "卸载脚本创建完成: uninstall.bat"
goto :eof

:: 显示安装信息
:show_info
echo.
echo ==========================================
echo %GREEN%Markdown 博客安装完成!%NC%
echo ==========================================
echo.
echo 项目目录: %SCRIPT_DIR%
echo.
echo 启动方式:
echo   开发模式: start-dev.bat
echo   生产模式: start-server.bat
echo.
echo 默认管理员账户:
echo   用户名: admin
echo   密码: admin
echo.
echo 访问地址:
echo   http://localhost:3000
echo.
echo 其他脚本:
echo   安装为服务: install-service.bat (需管理员权限)
echo   卸载程序: uninstall.bat
echo.
echo ==========================================
goto :eof

:: 主函数
:main
echo.
echo ==========================================
echo     Markdown 博客 一键安装脚本
echo     (Windows)
echo ==========================================
echo.

call :check_admin
call :detect_os
call :print_info "操作系统: %OS%"
call :check_nodejs
call :refresh_env
call :check_npm
call :install_dependencies
call :init_database
call :build_project
call :create_start_script
call :create_service
call :create_uninstall_script
call :show_info

echo.
echo 按任意键退出...
pause >nul
exit /b 0

:: 运行主函数
call :main
