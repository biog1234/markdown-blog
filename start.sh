#!/bin/bash

# 启动脚本 - 确保数据库路径正确

# 获取脚本所在目录的绝对路径
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# 设置环境变量（使用绝对路径）
export DATABASE_URL="file:$SCRIPT_DIR/blog.db"

echo "数据库路径: $DATABASE_URL"

# 检查数据库是否存在
if [ ! -f "blog.db" ]; then
    echo "数据库不存在，正在初始化..."
    bunx prisma db push
fi

# 启动服务
echo "启动服务..."
bun run start
