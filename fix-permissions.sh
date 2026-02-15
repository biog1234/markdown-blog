#!/bin/bash

# Markdown 博客权限修复脚本
# 用于解决构建和运行时的权限问题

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

# 获取脚本所在目录
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# 获取当前用户
CURRENT_USER=$(whoami)

echo ""
echo "=========================================="
echo "    Markdown 博客 权限修复工具"
echo "=========================================="
echo ""
echo "当前目录: $SCRIPT_DIR"
echo "当前用户: $CURRENT_USER"
echo ""

# 需要检查的目录
DIRS_TO_CHECK=(
    "."
    "src"
    "src/app"
    "prisma"
    "public"
    "public/uploads"
    "node_modules"
    ".next"
)

# 创建必要的目录
print_info "创建必要的目录..."
mkdir -p public/uploads
mkdir -p prisma

# 修复整个项目的权限
print_info "修复项目权限..."
sudo chown -R "$CURRENT_USER:$CURRENT_USER" "$SCRIPT_DIR" 2>/dev/null || chown -R "$CURRENT_USER:$CURRENT_USER" "$SCRIPT_DIR" 2>/dev/null || true

# 确保关键目录有写权限
print_info "设置目录权限..."
chmod -R u+rwX "$SCRIPT_DIR/src" 2>/dev/null || sudo chmod -R u+rwX "$SCRIPT_DIR/src" 2>/dev/null || true
chmod -R u+rwX "$SCRIPT_DIR/prisma" 2>/dev/null || sudo chmod -R u+rwX "$SCRIPT_DIR/prisma" 2>/dev/null || true
chmod -R u+rwX "$SCRIPT_DIR/public" 2>/dev/null || sudo chmod -R u+rwX "$SCRIPT_DIR/public" 2>/dev/null || true
chmod -R u+rwX "$SCRIPT_DIR/.next" 2>/dev/null || sudo chmod -R u+rwX "$SCRIPT_DIR/.next" 2>/dev/null || true

# 特别确保 uploads 目录可写
print_info "确保 uploads 目录可写..."
chmod 777 "$SCRIPT_DIR/public/uploads" 2>/dev/null || sudo chmod 777 "$SCRIPT_DIR/public/uploads" 2>/dev/null || true

# 验证权限
echo ""
print_info "验证关键目录权限..."

all_ok=true
for dir in "${DIRS_TO_CHECK[@]}"; do
    if [ -d "$SCRIPT_DIR/$dir" ]; then
        if [ -w "$SCRIPT_DIR/$dir" ]; then
            echo -e "  ${GREEN}✓${NC} $dir - 可写"
        else
            echo -e "  ${RED}✗${NC} $dir - 不可写"
            all_ok=false
        fi
    fi
done

echo ""
if [ "$all_ok" = true ]; then
    print_success "所有权限验证通过!"
else
    print_warning "部分目录权限仍有问题，尝试手动修复..."
    echo ""
    echo "请运行以下命令手动修复："
    echo "  sudo chown -R \$USER:\$USER $SCRIPT_DIR"
    echo "  chmod -R 755 $SCRIPT_DIR"
    echo "  chmod 777 $SCRIPT_DIR/public/uploads"
fi

echo ""
echo "=========================================="
echo "    权限修复完成!"
echo "=========================================="
echo ""
echo "现在可以重新启动服务:"
echo "  ./start-server.sh"
echo ""

# 需要检查的文件类型
print_info "检查目录权限..."

NEED_FIX=false

for dir in "${DIRS_TO_CHECK[@]}"; do
    if [ -d "$SCRIPT_DIR/$dir" ]; then
        # 获取所有者
        if [[ "$OSTYPE" == "darwin"* ]]; then
            owner=$(stat -f "%Su" "$SCRIPT_DIR/$dir" 2>/dev/null)
        else
            owner=$(stat -c "%U" "$SCRIPT_DIR/$dir" 2>/dev/null)
        fi

        # 检查读权限
        if [ ! -r "$SCRIPT_DIR/$dir" ]; then
            print_warning "目录不可读: $dir (所有者: $owner)"
            NEED_FIX=true
        fi

        # 检查执行权限（目录需要执行权限才能进入）
        if [ ! -x "$SCRIPT_DIR/$dir" ]; then
            print_warning "目录不可进入: $dir (所有者: $owner)"
            NEED_FIX=true
        fi

        # 检查所有者
        if [ "$owner" != "$CURRENT_USER" ] && [ "$owner" != "" ]; then
            print_warning "目录所有者不匹配: $dir (所有者: $owner, 当前: $CURRENT_USER)"
            NEED_FIX=true
        fi
    fi
done

if [ "$NEED_FIX" = true ]; then
    echo ""
    print_info "正在修复权限..."

    # 尝试不使用 sudo
    if chmod -R u+rwX "$SCRIPT_DIR/src" 2>/dev/null; then
        print_success "已修复 src 目录权限"
    else
        # 需要 sudo
        print_warning "需要管理员权限来修复..."
        sudo chown -R "$CURRENT_USER:$CURRENT_USER" "$SCRIPT_DIR"
        sudo chmod -R u+rwX "$SCRIPT_DIR/src"
        sudo chmod -R u+rwX "$SCRIPT_DIR/node_modules" 2>/dev/null || true
        sudo chmod -R u+rwX "$SCRIPT_DIR/.next" 2>/dev/null || true
        print_success "已修复所有权限"
    fi
else
    print_success "权限检查通过，无需修复"
fi

# 清理可能存在的锁文件
print_info "清理临时文件..."
rm -rf "$SCRIPT_DIR/.next/cache" 2>/dev/null || true

# 验证
print_info "验证权限..."
if [ -r "$SCRIPT_DIR/src/app/api/auth/login" ] && [ -x "$SCRIPT_DIR/src/app/api/auth/login" ]; then
    print_success "权限验证通过"
else
    print_error "权限验证失败，请手动检查"
    echo "尝试运行: sudo chown -R \$(whoami):\$(whoami) $SCRIPT_DIR"
    exit 1
fi

echo ""
echo "=========================================="
echo "    权限修复完成!"
echo "=========================================="
echo ""
echo "现在可以运行以下命令继续安装:"
echo "  npm run build"
echo ""
