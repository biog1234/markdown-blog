import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyPassword, createSession } from '@/lib/auth'

export async function POST(request: Request) {
  try {
    const { username, password } = await request.json()

    if (!username || !password) {
      return NextResponse.json({ error: '用户名和密码不能为空' }, { status: 400 })
    }

    const user = await db.user.findUnique({
      where: { username }
    })

    if (!user) {
      return NextResponse.json({ error: '用户名或密码错误' }, { status: 401 })
    }

    if (!verifyPassword(password, user.password)) {
      return NextResponse.json({ error: '用户名或密码错误' }, { status: 401 })
    }

    const token = await createSession(user.id)

    console.log('Login successful, token created:', token.substring(0, 10) + '...')

    const response = NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        role: user.role
      }
    })

    // 设置 Cookie - 使用更兼容的方式
    response.cookies.set({
      name: 'auth-token',
      value: token,
      httpOnly: true,
      secure: false,  // 开发环境设为 false
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60
    })

    console.log('Cookie set, checking response cookies:')
    console.log('Set-Cookie header:', response.headers.get('set-cookie'))

    return response
  } catch (error) {
    console.error('Login error:', error)
    return NextResponse.json({ error: '登录失败' }, { status: 500 })
  }
}
