#!/bin/bash

# Markdown 博客一键安装脚本 (Linux/macOS)
# 支持系统: Ubuntu, Debian, CentOS, Fedora, macOS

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

# 获取脚本所在目录
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# 检测操作系统
detect_os() {
    if [[ "$OSTYPE" == "linux-gnu"* ]]; then
        if [ -f /etc/os-release ]; then
            . /etc/os-release
            OS=$NAME
            if [[ "$ID" == "ubuntu" ]] || [[ "$ID" == "debian" ]]; then
                PKG_MANAGER="apt"
            elif [[ "$ID" == "centos" ]] || [[ "$ID" == "rhel" ]] || [[ "$ID" == "fedora" ]]; then
                PKG_MANAGER="yum"
            else
                PKG_MANAGER="unknown"
            fi
        fi
        SYSTEM="linux"
    elif [[ "$OSTYPE" == "darwin"* ]]; then
        OS="macOS"
        PKG_MANAGER="brew"
        SYSTEM="mac"
    else
        print_error "不支持的操作系统: $OSTYPE"
        exit 1
    fi
    print_info "检测到操作系统: $OS"
}

# 检查命令是否存在
command_exists() {
    command -v "$1" &> /dev/null
}

# 修复文件权限
fix_permissions() {
    print_info "检查并修复文件权限..."

    # 获取当前用户
    CURRENT_USER=$(whoami)

    # 如果当前不是 root，检查目录所有者
    if [ "$CURRENT_USER" != "root" ]; then
        # 检查关键目录的所有者
        local dirs_to_check=("src" "prisma" "public" ".next" "node_modules")
        for dir in "${dirs_to_check[@]}"; do
            if [ -d "$SCRIPT_DIR/$dir" ]; then
                local owner=$(stat -c "%U" "$SCRIPT_DIR/$dir" 2>/dev/null || stat -f "%Su" "$SCRIPT_DIR/$dir" 2>/dev/null)
                if [ "$owner" != "$CURRENT_USER" ]; then
                    print_warning "目录 $dir 所有者为 $owner，正在修复..."
                    sudo chown -R "$CURRENT_USER:$CURRENT_USER" "$SCRIPT_DIR/$dir"
                fi
            fi
        done
    fi

    # 确保 node_modules 和 .next 目录权限正确
    if [ -d "$SCRIPT_DIR/node_modules" ]; then
        chmod -R u+rw "$SCRIPT_DIR/node_modules" 2>/dev/null || sudo chmod -R u+rw "$SCRIPT_DIR/node_modules"
    fi

    if [ -d "$SCRIPT_DIR/.next" ]; then
        chmod -R u+rw "$SCRIPT_DIR/.next" 2>/dev/null || sudo chmod -R u+rw "$SCRIPT_DIR/.next"
    fi

    # 确保当前用户对 src 目录有完整权限
    if [ -d "$SCRIPT_DIR/src" ]; then
        chmod -R u+rwX "$SCRIPT_DIR/src" 2>/dev/null || sudo chmod -R u+rwX "$SCRIPT_DIR/src"
    fi

    print_success "权限检查完成"
}

# 安装 Node.js
install_nodejs() {
    print_info "正在安装 Node.js..."

    if [ "$PKG_MANAGER" = "apt" ]; then
        curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
        sudo apt-get install -y nodejs
    elif [ "$PKG_MANAGER" = "yum" ]; then
        curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -
        sudo yum install -y nodejs
    elif [ "$PKG_MANAGER" = "brew" ]; then
        brew install node
    else
        print_error "无法自动安装 Node.js，请手动安装"
        exit 1
    fi
}

# 安装 Bun (可选)
install_bun() {
    print_info "正在安装 Bun..."
    curl -fsSL https://bun.sh/install | bash
    export BUN_INSTALL="$HOME/.bun"
    export PATH="$BUN_INSTALL/bin:$PATH"
}

# 检查并安装依赖
check_dependencies() {
    print_info "检查系统依赖..."

    # 检查 curl
    if ! command_exists curl; then
        print_warning "curl 未安装，正在安装..."
        if [ "$PKG_MANAGER" = "apt" ]; then
            sudo apt-get update
            sudo apt-get install -y curl
        elif [ "$PKG_MANAGER" = "yum" ]; then
            sudo yum install -y curl
        elif [ "$PKG_MANAGER" = "brew" ]; then
            brew install curl
        fi
    fi

    # 检查 Node.js
    if ! command_exists node; then
        print_warning "Node.js 未安装"
        install_nodejs
    else
        NODE_VERSION=$(node -v | cut -d 'v' -f 2 | cut -d '.' -f 1)
        if [ "$NODE_VERSION" -lt 18 ]; then
            print_warning "Node.js 版本过低 (当前: $(node -v))，需要 18+"
            install_nodejs
        elif [ "$NODE_VERSION" -gt 22 ]; then
            print_warning "Node.js 版本 $(node -v) 可能与 Prisma 不兼容"
            print_warning "建议使用 Node.js 20.x 或 22.x LTS 版本"
            print_info "可以使用 nvm 切换版本: nvm install 20 && nvm use 20"
            echo ""
            read -p "是否继续安装？(y/N) " -n 1 -r
            echo
            if [[ ! $REPLY =~ ^[Yy]$ ]]; then
                exit 1
            fi
        else
            print_success "Node.js 已安装: $(node -v)"
        fi
    fi

    # 检查 npm
    if ! command_exists npm; then
        print_error "npm 未安装"
        exit 1
    else
        print_success "npm 已安装: $(npm -v)"
    fi

    # 检查 Bun (可选)
    if command_exists bun; then
        print_success "Bun 已安装: $(bun -v)"
        USE_BUN=true
    else
        print_info "Bun 未安装，将使用 npm"
        USE_BUN=false
    fi
}

# 安装项目依赖
install_project_dependencies() {
    print_info "正在安装项目依赖..."

    if [ "$USE_BUN" = true ]; then
        bun install
    else
        npm install
    fi

    print_success "项目依赖安装完成"
}

# 初始化数据库
init_database() {
    print_info "正在初始化数据库..."

    # 数据库路径已在 prisma/schema.prisma 中配置
    # 数据库文件将创建在 prisma/data.db

    # 生成 Prisma 客户端
    print_info "生成 Prisma 客户端..."
    npx prisma generate

    if [ $? -ne 0 ]; then
        print_error "Prisma 客户端生成失败"
        exit 1
    fi

    # 推送数据库结构
    print_info "创建数据库表..."
    npx prisma db push

    if [ $? -ne 0 ]; then
        print_error "数据库表创建失败"
        exit 1
    fi

    # 验证数据库文件是否存在
    if [ -f "prisma/data.db" ]; then
        print_success "数据库文件已创建: prisma/data.db"
    else
        print_warning "数据库文件不在预期位置，检查其他位置..."
        find . -name "*.db" -type f 2>/dev/null
    fi

    print_success "数据库初始化完成"
}

# 构建项目
build_project() {
    print_info "正在构建项目..."

    # 确保 uploads 目录存在
    mkdir -p public/uploads

    if [ "$USE_BUN" = true ]; then
        bun run build
    else
        npm run build
    fi

    print_success "项目构建完成"
}

# 创建启动脚本
create_start_script() {
    print_info "创建启动脚本..."

    cat > start-server.sh << 'STARTSCRIPT'
#!/bin/bash
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

# 检查是否已构建
if [ ! -d ".next/standalone" ]; then
    echo "项目未构建，正在构建..."
    npm run build
fi

# 查找 server.js 位置（排除 node_modules 中的文件）
SERVER_DIR=$(find .next/standalone -name "server.js" -not -path "*/node_modules/*" -exec dirname {} \; | head -1)

if [ -z "$SERVER_DIR" ]; then
    echo "错误：找不到 server.js"
    exit 1
fi

# 进入 server.js 所在目录启动
echo "正在启动 Markdown 博客..."
echo "Server directory: $SERVER_DIR"
cd "$SERVER_DIR"
NODE_ENV=production node server.js
STARTSCRIPT

    chmod +x start-server.sh
    print_success "启动脚本创建完成: start-server.sh"
}

# 创建 systemd 服务 (仅 Linux)
create_systemd_service() {
    if [ "$SYSTEM" = "linux" ]; then
        print_info "创建 systemd 服务..."

        SERVICE_FILE="/tmp/markdown-blog.service"

        cat > "$SERVICE_FILE" << SERVICEFILE
[Unit]
Description=Markdown Blog Service
After=network.target

[Service]
Type=simple
User=$USER
WorkingDirectory=$SCRIPT_DIR
ExecStart=/usr/bin/node $SCRIPT_DIR/.next/standalone/server.js
Restart=always
RestartSec=10
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
SERVICEFILE

        print_info "Systemd 服务文件已创建: $SERVICE_FILE"
        print_info "要安装为系统服务，请运行:"
        echo "  sudo cp $SERVICE_FILE /etc/systemd/system/"
        echo "  sudo systemctl daemon-reload"
        echo "  sudo systemctl enable markdown-blog"
        echo "  sudo systemctl start markdown-blog"
    fi
}

# 显示安装信息
show_info() {
    echo ""
    echo "=========================================="
    echo -e "${GREEN}Markdown 博客安装完成!${NC}"
    echo "=========================================="
    echo ""
    echo "项目目录: $SCRIPT_DIR"
    echo ""
    echo "启动方式:"
    echo "  开发模式: npm run dev"
    echo "  生产模式: ./start-server.sh"
    echo ""
    echo "默认管理员账户:"
    echo "  用户名: admin"
    echo "  密码: admin"
    echo ""
    echo "访问地址:"
    echo "  http://localhost:3000"
    echo ""
    if [ "$SYSTEM" = "linux" ]; then
        echo "要安装为系统服务，请查看上方的 systemd 说明"
    fi
    echo "=========================================="
}

# 主函数
main() {
    echo ""
    echo "=========================================="
    echo "    Markdown 博客 一键安装脚本"
    echo "    (Linux/macOS)"
    echo "=========================================="
    echo ""

    detect_os
    check_dependencies
    fix_permissions
    install_project_dependencies
    init_database
    build_project
    create_start_script
    create_systemd_service
    show_info
}

# 运行主函数
main
