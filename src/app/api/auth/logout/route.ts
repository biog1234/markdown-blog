import { NextResponse } from 'next/server'

export async function POST() {
  try {
    const response = NextResponse.json({ message: '已退出登录' })
    
    response.cookies.set('auth-token', '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 0
    })
    
    return response
  } catch (error) {
    console.error('Logout error:', error)
    return NextResponse.json({ error: '退出失败' }, { status: 500 })
  }
}
