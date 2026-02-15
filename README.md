# Markdown 博客

一个支持 Markdown 和 MathJax 数学公式的现代博客系统。

## 功能特性

- 📝 Markdown 编辑器，支持实时预览
- 🔢 MathJax 数学公式渲染
- 🎨 现代化 UI 设计（Tailwind CSS + shadcn/ui）
- 🔐 用户认证与管理
- 📱 响应式设计，支持移动端
- 🌙 深色模式支持
- 📦 一键安装部署

## 技术栈

- **前端**: Next.js 16, React 19, TypeScript
- **样式**: Tailwind CSS, shadcn/ui
- **数据库**: SQLite (Prisma ORM)
- **数学公式**: MathJax 3

## 快速开始

### Windows
```bash
# 双击运行 install.bat 或
powershell -ExecutionPolicy Bypass -File install.ps1
```

### Linux/macOS
```bash
chmod +x install.sh
./install.sh
```

### 手动安装
```bash
# 安装依赖
npm install

# 初始化数据库
npx prisma generate
npx prisma db push

# 开发模式
npm run dev

# 生产模式
npm run build
npm run start
```

## 默认账户

- 用户名: `admin`
- 密码: `admin`

## 项目结构

```
├── src/
│   ├── app/              # Next.js App Router
│   ├── components/       # React 组件
│   ├── hooks/           # 自定义 Hooks
│   └── lib/             # 工具函数
├── prisma/              # 数据库 Schema
├── public/              # 静态资源
└── scripts/             # 构建脚本
```

## 打包发布

```bash
# Windows
.\build-package.ps1

# Linux/macOS
./build-package.sh
```

打包后的文件位于 `dist/` 目录，版本号自动递增。

## 访问地址

- 开发模式: http://localhost:3000
- 生产模式: http://localhost:3000

## License

MIT
