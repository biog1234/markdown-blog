import { PrismaClient } from '@prisma/client'
import path from 'path'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

// 在 standalone 模式下，工作目录可能是 .next/standalone/
// 需要动态计算数据库的绝对路径
function getDatabaseUrl(): string | undefined {
  // 如果已经设置了环境变量，使用环境变量
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL
  }

  // 否则，计算绝对路径
  // 在 standalone 模式下，需要回到项目根目录
  const projectRoot = process.cwd()
  const dbPath = path.join(projectRoot, 'prisma', 'data.db')
  return `file:${dbPath}`
}

// 设置数据库 URL
const databaseUrl = getDatabaseUrl()
if (databaseUrl) {
  process.env.DATABASE_URL = databaseUrl
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db
