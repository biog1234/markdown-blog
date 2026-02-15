#!/bin/bash

# Markdown 博客系统一键部署脚本
# 使用方法: chmod +x deploy.sh && ./deploy.sh

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 打印函数
print_info() { echo -e "${BLUE}[INFO]${NC} $1"; }
print_success() { echo -e "${GREEN}[SUCCESS]${NC} $1"; }
print_warning() { echo -e "${YELLOW}[WARNING]${NC} $1"; }
print_error() { echo -e "${RED}[ERROR]${NC} $1"; }

# 检查命令是否存在
check_command() {
    if command -v "$1" &> /dev/null; then
        print_success "$1 已安装"
        return 0
    else
        print_warning "$1 未安装"
        return 1
    fi
}

# 检查并安装 bun
install_bun() {
    if check_command bun; then
        return 0
    fi
    
    print_info "正在安装 bun..."
    curl -fsSL https://bun.sh/install | bash
    
    # 添加到当前 shell 会话
    export BUN_INSTALL="$HOME/.bun"
    export PATH="$BUN_INSTALL/bin:$PATH"
    
    # 添加到 .bashrc 和 .profile 以便持久化
    if [ -f "$HOME/.bashrc" ]; then
        if ! grep -q 'BUN_INSTALL' "$HOME/.bashrc"; then
            echo '' >> "$HOME/.bashrc"
            echo '# Bun' >> "$HOME/.bashrc"
            echo 'export BUN_INSTALL="$HOME/.bun"' >> "$HOME/.bashrc"
            echo 'export PATH="$BUN_INSTALL/bin:$PATH"' >> "$HOME/.bashrc"
            print_info "已将 bun 添加到 ~/.bashrc"
        fi
    fi
    
    if [ -f "$HOME/.profile" ]; then
        if ! grep -q 'BUN_INSTALL' "$HOME/.profile"; then
            echo '' >> "$HOME/.profile"
            echo '# Bun' >> "$HOME/.profile"
            echo 'export BUN_INSTALL="$HOME/.bun"' >> "$HOME/.profile"
            echo 'export PATH="$BUN_INSTALL/bin:$PATH"' >> "$HOME/.profile"
            print_info "已将 bun 添加到 ~/.profile"
        fi
    fi
    
    # 再次检查
    if command -v bun &> /dev/null; then
        print_success "bun 安装成功"
        return 0
    elif [ -f "$HOME/.bun/bin/bun" ]; then
        print_success "bun 安装成功 (需要重新加载 shell)"
        return 0
    else
        print_error "bun 安装失败，请手动安装"
        print_info "手动安装: curl -fsSL https://bun.sh/install | bash"
        print_info "然后运行: source ~/.bashrc"
        return 1
    fi
}

# 主函数
main() {
    echo ""
    echo "=========================================="
    echo "   Markdown 博客系统 v1.0 部署脚本"
    echo "=========================================="
    echo ""
    
    # 1. 检查系统环境
    print_info "步骤 1/6: 检查系统环境..."
    
    # 检查操作系统
    OS=$(uname -s)
    print_info "操作系统: $OS"
    
    # 检查 Node.js (可选)
    if check_command node; then
        NODE_VERSION=$(node -v 2>/dev/null || echo "unknown")
        print_info "Node.js 版本: $NODE_VERSION"
    fi
    
    echo ""
    
    # 2. 安装 bun
    print_info "步骤 2/6: 检查并安装 bun..."
    if ! install_bun; then
        print_error "bun 安装失败，退出部署"
        exit 1
    fi
    echo ""
    
    # 3. 安装项目依赖
    print_info "步骤 3/6: 安装项目依赖..."
    
    # 获取脚本所在目录
    SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
    cd "$SCRIPT_DIR"
    
    print_info "工作目录: $SCRIPT_DIR"
    
    # 检查 package.json 是否存在
    if [ ! -f "package.json" ]; then
        print_error "未找到 package.json，请确保在项目根目录运行此脚本"
        exit 1
    fi
    
    print_info "正在运行 bun install..."
    bun install
    
    if [ $? -eq 0 ]; then
        print_success "依赖安装成功"
    else
        print_error "依赖安装失败"
        exit 1
    fi
    echo ""
    
    # 4. 配置环境变量
    print_info "步骤 4/6: 配置环境变量..."
    
    # 使用绝对路径确保数据库位置一致
    PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
    
    if [ ! -f ".env" ]; then
        print_info "创建 .env 文件..."
        echo "DATABASE_URL=\"file:$PROJECT_DIR/blog.db\"" > .env
        print_success ".env 文件已创建"
        print_info "数据库路径: $PROJECT_DIR/blog.db"
    else
        print_success ".env 文件已存在"
    fi
    echo ""
    
    # 5. 初始化数据库
    print_info "步骤 5/6: 初始化数据库..."
    
    # 检查 prisma 目录
    if [ -d "prisma" ]; then
        # 先生成 Prisma client
        print_info "生成 Prisma client..."
        bun run postinstall 2>/dev/null || bunx prisma generate
        
        print_info "正在运行 bun run db:push..."
        bun run db:push
        
        if [ $? -eq 0 ]; then
            print_success "数据库初始化成功"
        else
            print_error "数据库初始化失败"
            exit 1
        fi
    else
        print_warning "未找到 prisma 目录，跳过数据库初始化"
    fi
    echo ""
    
    # 6. 构建项目
    print_info "步骤 6/6: 构建项目..."
    print_info "正在运行 bun run build..."
    bun run build
    
    if [ $? -eq 0 ]; then
        print_success "项目构建成功"
    else
        print_error "项目构建失败"
        exit 1
    fi
    echo ""
    
    # 部署完成
    echo "=========================================="
    print_success "🎉 部署完成！"
    echo "=========================================="
    echo ""
    
    # 检查 bun 是否在 PATH 中
    if ! command -v bun &> /dev/null; then
        print_warning "bun 已安装但需要重新加载 shell 配置"
        echo ""
        echo "请运行以下命令使 bun 生效:"
        echo "  source ~/.bashrc"
        echo ""
        echo "或者直接使用完整路径:"
        echo "  ~/.bun/bin/bun run start"
        echo ""
    fi
    
    # 显示数据库位置
    if [ -f "blog.db" ]; then
        print_info "数据库文件: $PROJECT_DIR/blog.db"
    fi
    
    echo "启动方式:"
    echo "  开发模式: bun run dev"
    echo "  生产模式: bun run start"
    echo ""
    echo "默认管理员账户:"
    echo "  用户名: admin"
    echo "  密码: admin"
    echo ""
    echo "访问地址: http://localhost:3000"
    echo ""
}

# 运行主函数
main "$@"
