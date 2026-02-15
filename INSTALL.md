# Markdown 博客 一键安装部署指南

## 系统要求

- **Node.js**: 18.x 或更高版本
- **操作系统**: Windows 10/11, Linux (Ubuntu/Debian/CentOS), macOS

## Windows 安装

### 方式一：批处理脚本 (推荐新手)

双击运行 `install.bat`，按照提示完成安装。

### 方式二：PowerShell 脚本 (推荐高级用户)

右键点击 `install.ps1`，选择"使用 PowerShell 运行"。

或打开 PowerShell 执行：
```powershell
# 正常安装
.\install.ps1

# 使用国内镜像加速
.\install.ps1 -UseMirror

# 显示帮助
.\install.ps1 -Help
```

### Windows 安装后启动

```bash
# 开发模式 (支持热重载)
.\start-dev.bat

# 生产模式
.\start-server.bat
```

### 安装为 Windows 服务

以管理员身份运行：
```bash
.\install-service.bat
```

## Linux/macOS 安装

### 一键安装

```bash
# 添加执行权限
chmod +x install.sh

# 运行安装脚本
./install.sh
```

### Linux 安装后启动

```bash
# 开发模式
npm run dev

# 生产模式
./start-server.sh
```

### 安装为 systemd 服务 (Linux)

```bash
# 复制服务文件
sudo cp /tmp/markdown-blog.service /etc/systemd/system/

# 重载 systemd
sudo systemctl daemon-reload

# 启用并启动服务
sudo systemctl enable markdown-blog
sudo systemctl start markdown-blog

# 查看状态
sudo systemctl status markdown-blog
```

## 手动安装

如果自动安装脚本无法正常工作，可以手动执行以下步骤：

```bash
# 1. 安装依赖
npm install

# 2. 创建数据库配置
echo 'DATABASE_URL="file:./data.db"' > .env

# 3. 初始化数据库
npx prisma generate
npx prisma db push

# 4. 构建项目
npm run build

# 5. 启动服务
npm run start
```

## 默认账户

安装完成后，系统会自动创建管理员账户：

- **用户名**: `admin`
- **密码**: `admin`

⚠️ 请登录后立即修改密码！

## 目录结构

```
markdown-blog/
├── install.sh          # Linux/macOS 安装脚本
├── install.bat         # Windows 批处理安装脚本
├── install.ps1         # Windows PowerShell 安装脚本
├── start-server.sh     # Linux 生产启动脚本
├── start-server.bat    # Windows 生产启动脚本
├── start-dev.bat       # Windows 开发启动脚本
├── install-service.bat # Windows 服务安装脚本
├── uninstall.bat       # 卸载脚本
├── package.json        # 项目配置
├── prisma/             # 数据库配置
│   └── schema.prisma   # 数据库模型
├── src/                # 源代码
│   ├── app/            # Next.js 应用
│   └── components/     # React 组件
└── public/             # 静态资源
```

## 环境变量

在 `.env` 文件中配置：

```env
# 数据库连接 (SQLite)
DATABASE_URL="file:./data.db"

# 或者使用其他数据库
# PostgreSQL: DATABASE_URL="postgresql://user:password@localhost:5432/blog"
# MySQL: DATABASE_URL="mysql://user:password@localhost:3306/blog"
```

## 故障排除

### Node.js 版本过低

```bash
# 使用 nvm 安装 Node.js 20
nvm install 20
nvm use 20
```

### 端口被占用

```bash
# Windows
netstat -ano | findstr :3000
taskkill /PID <PID> /F

# Linux/macOS
lsof -i :3000
kill -9 <PID>
```

### 数据库错误

```bash
# 重置数据库
npx prisma db push --force-reset
```

### 依赖安装失败

```bash
# 清除缓存并重新安装
rm -rf node_modules package-lock.json
npm cache clean --force
npm install
```

## 技术支持

如有问题，请查看项目文档或提交 Issue。
