import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { writeFile, mkdir, copyFile } from 'fs/promises'
import { existsSync } from 'fs'
import path from 'path'

// 上传文件
export async function POST(request: Request) {
  try {
    // 检查权限
    const currentUser = await getCurrentUser()
    if (!currentUser || currentUser.role !== 'admin') {
      return NextResponse.json({ error: '权限不足' }, { status: 403 })
    }

    const formData = await request.formData()
    const file = formData.get('file') as File | null

    if (!file) {
      return NextResponse.json({ error: '未选择文件' }, { status: 400 })
    }

    // 验证文件类型
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json({ error: '不支持的文件类型，仅支持 JPG、PNG、GIF、WebP' }, { status: 400 })
    }

    // 验证文件大小 (最大 5MB)
    const maxSize = 5 * 1024 * 1024
    if (file.size > maxSize) {
      return NextResponse.json({ error: '文件大小不能超过 5MB' }, { status: 400 })
    }

    // 生成文件名 - 直接保存到 public 根目录
    const timestamp = Date.now()
    const randomStr = Math.random().toString(36).substring(2, 8)
    const ext = file.name.split('.').pop() || 'jpg'
    const fileName = `avatar-${timestamp}-${randomStr}.${ext}`

    // 获取项目根目录
    let projectRoot = process.cwd()

    // 检查是否在 standalone 目录中
    if (projectRoot.includes('.next/standalone') || projectRoot.includes('.next\\standalone')) {
      projectRoot = path.resolve(projectRoot, '..', '..')
    }

    // 保存到 public 根目录
    const publicDir = path.join(projectRoot, 'public')
    if (!existsSync(publicDir)) {
      await mkdir(publicDir, { recursive: true })
    }

    const filePath = path.join(publicDir, fileName)
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    await writeFile(filePath, buffer)

    // 同时复制到 standalone 的 public 目录（如果存在）
    const standalonePublicDir = path.join(projectRoot, '.next', 'standalone', 'public')
    if (existsSync(standalonePublicDir)) {
      const standaloneFilePath = path.join(standalonePublicDir, fileName)
      await copyFile(filePath, standaloneFilePath).catch(() => {})
    }

    // 返回公开 URL（直接在根路径）
    const publicUrl = `/${fileName}`

    return NextResponse.json({
      message: '上传成功',
      url: publicUrl,
      fileName
    })
  } catch (error) {
    console.error('Upload error:', error)
    return NextResponse.json({
      error: '上传失败: ' + (error instanceof Error ? error.message : String(error))
    }, { status: 500 })
  }
}
