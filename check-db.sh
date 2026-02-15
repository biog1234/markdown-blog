#!/bin/bash

# 数据库诊断和修复脚本

echo "=========================================="
echo "  Markdown 博客 数据库诊断工具"
echo "=========================================="
echo ""

cd "$(dirname "$0")"

echo "1. 检查数据库文件位置..."
echo ""

# 查找所有 .db 文件
echo "找到的数据库文件:"
find . -name "*.db" -type f 2>/dev/null | while read f; do
    size=$(ls -lh "$f" | awk '{print $5}')
    echo "  - $f ($size)"
done

if [ -z "$(find . -name '*.db' -type f 2>/dev/null)" ]; then
    echo "  (未找到数据库文件)"
fi

echo ""
echo "2. 检查 prisma/schema.prisma 配置..."
echo ""
grep -A2 "datasource db" prisma/schema.prisma

echo ""
echo "3. 检查 node_modules/@prisma/client..."
if [ -d "node_modules/@prisma/client" ]; then
    echo "  ✓ Prisma 客户端已安装"
else
    echo "  ✗ Prisma 客户端未安装"
fi

echo ""
echo "4. 尝试初始化数据库..."
echo ""

# 清理旧数据库（如果位置不对）
if [ -d "prisma/prisma" ]; then
    echo "发现错误的数据库目录 prisma/prisma，正在清理..."
    rm -rf prisma/prisma
fi

# 重新生成 Prisma 客户端
echo "重新生成 Prisma 客户端..."
npx prisma generate

# 推送数据库结构
echo "创建数据库表..."
npx prisma db push

echo ""
echo "5. 验证数据库..."
echo ""

if [ -f "prisma/data.db" ]; then
    echo "  ✓ 数据库已正确创建在 prisma/data.db"
    size=$(ls -lh prisma/data.db | awk '{print $5}')
    echo "  文件大小: $size"
else
    echo "  ✗ 数据库未在预期位置创建"
    echo ""
    echo "当前数据库文件:"
    find . -name "*.db" -type f 2>/dev/null
fi

echo ""
echo "=========================================="
echo "  诊断完成"
echo "=========================================="
echo ""
echo "如果数据库已正确创建，请运行:"
echo "  npm run build"
echo "  npm run start"
echo ""
