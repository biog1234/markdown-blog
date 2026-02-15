import { db } from './db'
import { cookies } from 'next/headers'
import { randomBytes, createHash } from 'crypto'

// 密码哈希
export function hashPassword(password: string): string {
  return createHash('sha256').update(password + 'blog-salt-2024').digest('hex')
}

// 验证密码
export function verifyPassword(password: string, hash: string): boolean {
  return hashPassword(password) === hash
}

// 生成 session token
export function generateToken(): string {
  return randomBytes(32).toString('hex')
}

// 创建 session (存储到数据库)
export async function createSession(userId: string): Promise<string> {
  const token = generateToken()
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7天
  
  await db.session.create({
    data: {
      userId,
      token,
      expiresAt
    }
  })
  
  return token
}

// 验证 session (从数据库读取)
export async function validateSession(token: string): Promise<{ userId: string } | null> {
  const session = await db.session.findUnique({
    where: { token }
  })
  
  if (!session) return null
  
  if (session.expiresAt < new Date()) {
    // 删除过期 session
    await db.session.delete({ where: { token } })
    return null
  }
  
  return { userId: session.userId }
}

// 删除 session
export async function deleteSession(token: string): Promise<void> {
  try {
    await db.session.delete({ where: { token } })
  } catch {
    // Session may not exist
  }
}

// 获取当前用户
export async function getCurrentUser(): Promise<{
  id: string
  username: string
  role: string
} | null> {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('auth-token')?.value
    
    console.log('getCurrentUser - token:', token ? 'exists' : 'missing')
    
    if (!token) return null
    
    const session = await validateSession(token)
    console.log('getCurrentUser - session:', session ? 'valid' : 'invalid')
    
    if (!session) return null
    
    const user = await db.user.findUnique({
      where: { id: session.userId },
      select: { id: true, username: true, role: true }
    })
    
    console.log('getCurrentUser - user:', user ? `${user.username} (${user.role})` : 'not found')
    
    return user
  } catch (error) {
    console.error('getCurrentUser error:', error)
    return null
  }
}

// 检查是否是管理员
export async function isAdmin(): Promise<boolean> {
  const user = await getCurrentUser()
  return user?.role === 'admin'
}

// 检查是否已登录
export async function isLoggedIn(): Promise<boolean> {
  const user = await getCurrentUser()
  return user !== null
}

// 初始化默认管理员
export async function initDefaultAdmin(): Promise<void> {
  const existingAdmin = await db.user.findUnique({
    where: { username: 'admin' }
  })
  
  if (!existingAdmin) {
    await db.user.create({
      data: {
        username: 'admin',
        password: hashPassword('admin'),
        role: 'admin'
      }
    })
    console.log('Default admin user created: admin/admin')
  }
}

// 重置管理员密码
export async function resetAdminPassword(newPassword: string): Promise<boolean> {
  try {
    await db.user.update({
      where: { username: 'admin' },
      data: { password: hashPassword(newPassword) }
    })
    return true
  } catch {
    return false
  }
}

// 清理过期 sessions
export async function cleanExpiredSessions(): Promise<void> {
  await db.session.deleteMany({
    where: {
      expiresAt: { lt: new Date() }
    }
  })
}
