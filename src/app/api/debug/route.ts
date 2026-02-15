import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { db } from '@/lib/db'

// 调试 API - 查看当前认证状态
export async function GET() {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get('auth-token')?.value

    // 查询所有用户
    const allUsers = await db.user.findMany({
      select: { id: true, username: true, role: true }
    })

    // 查询所有 session
    const allSessions = await db.session.findMany({
      select: { id: true, userId: true, token: true, expiresAt: true }
    })

    let currentUser = null
    let currentSession = null

    if (token) {
      currentSession = await db.session.findUnique({
        where: { token }
      })

      if (currentSession) {
        currentUser = await db.user.findUnique({
          where: { id: currentSession.userId },
          select: { id: true, username: true, role: true }
        })
      }
    }

    return NextResponse.json({
      cookie: {
        exists: !!token,
        tokenPreview: token ? token.substring(0, 10) + '...' : null
      },
      currentSession,
      currentUser,
      allUsers,
      sessionsCount: allSessions.length
    })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}
