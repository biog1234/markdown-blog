#!/bin/bash

# Markdown 博客打包脚本
# 生成可部署的安装包
# 自动递增版本号，保留旧版本包

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

print_info() { echo -e "${BLUE}[INFO]${NC} $1"; }
print_success() { echo -e "${GREEN}[SUCCESS]${NC} $1"; }
print_warning() { echo -e "${YELLOW}[WARNING]${NC} $1"; }
print_error() { echo -e "${RED}[ERROR]${NC} $1"; }

# 版本号递增函数
increment_version() {
    local version=$1
    local parts=(${version//./ })
    local major=${parts[0]}
    local minor=${parts[1]}
    local patch=${parts[2]}

    # 递增 patch 版本号
    patch=$((patch + 1))
    if [ $patch -ge 100 ]; then
        patch=0
        minor=$((minor + 1))
    fi
    if [ $minor -ge 100 ]; then
        minor=0
        major=$((major + 1))
    fi

    echo "${major}.${minor}.${patch}"
}

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DIST_DIR="${SCRIPT_DIR}/dist"
PACKAGE_JSON="${SCRIPT_DIR}/package.json"

# 获取当前版本号
OLD_VERSION=$(node -p "require('${PACKAGE_JSON}').version" 2>/dev/null || echo "0.0.0")

# 递增版本号
NEW_VERSION=$(increment_version "${OLD_VERSION}")

print_info "版本升级: ${OLD_VERSION} -> ${NEW_VERSION}"

# 更新 package.json 中的版本号
node -e "const fs=require('fs'); const pkg=JSON.parse(fs.readFileSync('${PACKAGE_JSON}')); pkg.version='${NEW_VERSION}'; fs.writeFileSync('${PACKAGE_JSON}', JSON.stringify(pkg, null, 2) + '\n');"
print_success "package.json 版本号已更新"

PACKAGE_NAME="markdown-blog-v${NEW_VERSION}"

print_info "包名: ${PACKAGE_NAME}"

# 创建 dist 目录（不删除旧的）
mkdir -p "${DIST_DIR}"

# 删除同版本名的旧文件（如果存在）
rm -f "${DIST_DIR}/${PACKAGE_NAME}.tar.gz" 2>/dev/null || true
rm -f "${DIST_DIR}/${PACKAGE_NAME}.zip" 2>/dev/null || true

# 需要打包的文件和目录
INCLUDE_FILES=(
    "package.json"
    "package-lock.json"
    "next.config.ts"
    "tsconfig.json"
    "postcss.config.mjs"
    "tailwind.config.ts"
    "components.json"
    ".env.example"
    "prisma"
    "public"
    "src"
    "install.sh"
    "install.bat"
    "install.ps1"
    "fix-permissions.sh"
    "INSTALL.md"
)

# 需要排除的文件
EXCLUDE_PATTERNS=(
    "node_modules"
    ".next"
    "*.db"
    "*.db-journal"
    ".env"
    "*.log"
    "dist"
)

# 创建临时目录
TEMP_DIR=$(mktemp -d)
PACKAGE_DIR="${TEMP_DIR}/${PACKAGE_NAME}"
mkdir -p "${PACKAGE_DIR}"

print_info "复制项目文件..."

# 复制文件
for item in "${INCLUDE_FILES[@]}"; do
    if [ -e "${SCRIPT_DIR}/${item}" ]; then
        cp -r "${SCRIPT_DIR}/${item}" "${PACKAGE_DIR}/"
    fi
done

# 创建 .env.example 如果不存在
if [ ! -f "${PACKAGE_DIR}/.env.example" ]; then
    echo 'DATABASE_URL="file:./data.db"' > "${PACKAGE_DIR}/.env.example"
fi

# Fix build script for release package
BUILD_SCRIPT='next build && SERVER_DIR=$(find .next/standalone -name "server.js" -not -path "*/node_modules/*" -exec dirname {} \; | head -1) && mkdir -p "$SERVER_DIR/.next/static" && cp -r .next/static/* "$SERVER_DIR/.next/static/" && cp -r public "$SERVER_DIR/"'
node -e "const fs=require('fs'); const pkg=JSON.parse(fs.readFileSync('${PACKAGE_DIR}/package.json','utf8')); pkg.scripts.build=process.argv[2]; fs.writeFileSync('${PACKAGE_DIR}/package.json', JSON.stringify(pkg, null, 2) + '\n');" "$BUILD_SCRIPT"
print_info "Fixed build script for release"

# 创建 README.md
cat > "${PACKAGE_DIR}/README.md" << 'EOF'
# Markdown 博客

一个支持 Markdown 和 MathJax 数学公式的现代博客系统。

## 快速开始

### Windows
双击运行 `install.bat` 或右键 `install.ps1` 使用 PowerShell 运行。

### Linux/macOS
```bash
chmod +x install.sh
./install.sh
```

### 手动安装
```bash
npm install
cp .env.example .env
npx prisma generate
npx prisma db push
npm run build
npm run start
```

## 默认账户
- 用户名: admin
- 密码: admin

## 详细文档
请查看 INSTALL.md 获取详细安装说明。
EOF

print_info "创建压缩包..."

cd "${TEMP_DIR}"

# 创建 tar.gz 包 (Linux/macOS) - 包含目录名
tar -czf "${DIST_DIR}/${PACKAGE_NAME}.tar.gz" "${PACKAGE_NAME}"
print_success "已创建: ${DIST_DIR}/${PACKAGE_NAME}.tar.gz"

# 创建 zip 包 (Windows) - 包含目录名
if command -v zip &> /dev/null; then
    zip -rq "${DIST_DIR}/${PACKAGE_NAME}.zip" "${PACKAGE_NAME}"
    print_success "已创建: ${DIST_DIR}/${PACKAGE_NAME}.zip"
else
    print_warning "zip 命令未找到，跳过创建 zip 包"
fi

# 清理临时目录
rm -rf "${TEMP_DIR}"

print_info "计算文件大小..."
ls -lh "${DIST_DIR}/"

print_success "打包完成!"
echo ""
echo "输出目录: ${DIST_DIR}"
echo "新版本: v${NEW_VERSION}"
echo ""
echo "dist 目录中的所有版本:"
ls -la "${DIST_DIR}/"
