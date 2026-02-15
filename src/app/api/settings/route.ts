import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'

// 默认设置
const defaultSettings: Record<string, string> = {
  siteName: 'Markdown 博客',
  siteDescription: '支持 Markdown & MathJax 数学公式的博客系统',
  footerText: '支持 Markdown & MathJax 数学公式的博客系统',
  authorName: '博主',
  authorAvatar: '/biog_head.jpg',
  authorBio: '这是一个热爱分享的技术博主。',
  authorEmail: '',
  authorGithub: '',
  announcementTitle: '公告',
  announcementContent: '',
  announcementEnabled: 'false',
}

// 获取设置
export async function GET() {
  try {
    const settings = await db.setting.findMany()
    
    // 转换为对象格式，并填充默认值
    const result: Record<string, string> = { ...defaultSettings }
    for (const setting of settings) {
      result[setting.key] = setting.value
    }
    
    return NextResponse.json({ settings: result })
  } catch (error) {
    console.error('Get settings error:', error)
    return NextResponse.json({ settings: defaultSettings })
  }
}

// 更新设置（仅管理员）
export async function PUT(request: Request) {
  try {
    const currentUser = await getCurrentUser()
    
    if (!currentUser || currentUser.role !== 'admin') {
      return NextResponse.json({ error: '权限不足' }, { status: 403 })
    }
    
    const body = await request.json()
    const { settings } = body
    
    if (!settings || typeof settings !== 'object') {
      return NextResponse.json({ error: '无效的设置数据' }, { status: 400 })
    }
    
    // 批量更新设置
    for (const [key, value] of Object.entries(settings)) {
      if (typeof value === 'string') {
        await db.setting.upsert({
          where: { key },
          update: { value },
          create: { key, value }
        })
      }
    }
    
    return NextResponse.json({ message: '设置已保存' })
  } catch (error) {
    console.error('Update settings error:', error)
    return NextResponse.json({ error: '保存设置失败' }, { status: 500 })
  }
}
