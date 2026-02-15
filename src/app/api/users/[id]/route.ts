import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser, hashPassword } from '@/lib/auth'

// 更新用户（仅管理员）
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await getCurrentUser()
    
    if (!currentUser || currentUser.role !== 'admin') {
      return NextResponse.json({ error: '权限不足' }, { status: 403 })
    }
    
    const { id } = await params
    const { password, role } = await request.json()
    
    const existingUser = await db.user.findUnique({ where: { id } })
    if (!existingUser) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 })
    }
    
    const updateData: { password?: string; role?: string } = {}
    
    if (password) {
      updateData.password = hashPassword(password)
    }
    
    if (role) {
      updateData.role = role
    }
    
    const user = await db.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        username: true,
        role: true,
        updatedAt: true
      }
    })
    
    return NextResponse.json(user)
  } catch (error) {
    console.error('Update user error:', error)
    return NextResponse.json({ error: '更新用户失败' }, { status: 500 })
  }
}

// 删除用户（仅管理员，admin不能删除）
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await getCurrentUser()
    
    if (!currentUser || currentUser.role !== 'admin') {
      return NextResponse.json({ error: '权限不足' }, { status: 403 })
    }
    
    const { id } = await params
    
    const existingUser = await db.user.findUnique({ where: { id } })
    if (!existingUser) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 })
    }
    
    // admin 账户不能删除
    if (existingUser.username === 'admin') {
      return NextResponse.json({ error: 'admin 账户不能删除' }, { status: 400 })
    }
    
    await db.user.delete({ where: { id } })
    
    return NextResponse.json({ message: '用户已删除' })
  } catch (error) {
    console.error('Delete user error:', error)
    return NextResponse.json({ error: '删除用户失败' }, { status: 500 })
  }
}
