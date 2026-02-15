#!/usr/bin/env node

const fs = require('fs')
const path = require('path')
const { execSync } = require('child_process')

const packageJsonPath = path.join(__dirname, '..', 'package.json')
const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'))

// 解析当前版本
function parseVersion(version) {
  const parts = version.split('.').map(Number)
  return {
    major: parts[0] || 0,
    minor: parts[1] || 0,
    patch: parts[2] || 0
  }
}

// 版本号递增
function incrementVersion(version) {
  const v = parseVersion(version)
  v.patch += 1
  if (v.patch >= 100) {
    v.patch = 0
    v.minor += 1
  }
  if (v.minor >= 100) {
    v.minor = 0
    v.major += 1
  }
  return `${v.major}.${v.minor}.${v.patch}`
}

// 获取旧版本号用于备份
const oldVersion = packageJson.version
const newVersion = incrementVersion(oldVersion)

console.log(`\n📦 版本升级: ${oldVersion} -> ${newVersion}\n`)

// 更新 package.json 中的版本号
packageJson.version = newVersion
fs.writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2) + '\n')
console.log('✅ package.json 版本号已更新')

// 备份旧的 .next 目录（如果存在）
const nextDir = path.join(__dirname, '..', '.next')
const backupDir = path.join(__dirname, '..', `.next-v${oldVersion}`)

if (fs.existsSync(nextDir)) {
  // 如果备份目录已存在，先删除
  if (fs.existsSync(backupDir)) {
    console.log(`🗑️  删除已存在的旧备份: .next-v${oldVersion}`)
    fs.rmSync(backupDir, { recursive: true, force: true })
  }

  // 重命名当前 .next 目录为带版本号的备份
  fs.renameSync(nextDir, backupDir)
  console.log(`📁 旧版本已备份到: .next-v${oldVersion}`)
}

// 执行构建
console.log('\n🔨 开始构建...\n')
try {
  execSync('next build', { stdio: 'inherit' })

  // 复制静态文件到 standalone 目录
  const standaloneDir = path.join(nextDir, 'standalone')
  const staticDir = path.join(nextDir, 'static')
  const publicDir = path.join(__dirname, '..', 'public')

  if (fs.existsSync(staticDir)) {
    const targetStaticDir = path.join(standaloneDir, '.next', 'static')
    fs.mkdirSync(path.dirname(targetStaticDir), { recursive: true })
    fs.cpSync(staticDir, targetStaticDir, { recursive: true })
    console.log('✅ 静态文件已复制到 standalone 目录')
  }

  if (fs.existsSync(publicDir)) {
    const targetPublicDir = path.join(standaloneDir, 'public')
    fs.cpSync(publicDir, targetPublicDir, { recursive: true })
    console.log('✅ public 目录已复制到 standalone 目录')
  }

  console.log(`\n🎉 构建完成!`)
  console.log(`   新版本: v${newVersion}`)
  console.log(`   构建目录: .next/`)
  if (fs.existsSync(backupDir)) {
    console.log(`   旧版本备份: .next-v${oldVersion}/`)
  }
  console.log('')
} catch (error) {
  console.error('\n❌ 构建失败!')
  // 恢复版本号
  packageJson.version = oldVersion
  fs.writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2) + '\n')
  console.log(`⚠️  版本号已恢复为 ${oldVersion}`)
  process.exit(1)
}
