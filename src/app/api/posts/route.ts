import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'

// GET - 获取文章列表
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const published = searchParams.get('published')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '10')
    const skip = (page - 1) * limit

    const currentUser = await getCurrentUser()
    
    // 构建查询条件
    let where: Record<string, unknown>
    
    if (published === 'true') {
      // 博客前台模式：只显示已发布的文章
      if (!currentUser) {
        // 未登录用户：只能看公开文章
        where = { published: true, visibility: 'public' }
      } else if (currentUser.role === 'admin') {
        // 管理员可以看到所有已发布文章
        where = { published: true }
      } else {
        // 已登录普通用户：可以看公开 + 登录可见的文章
        where = {
          published: true,
          OR: [
            { visibility: 'public' },
            { visibility: 'login' }
          ]
        }
      }
    } else {
      // 管理后台模式
      if (currentUser?.role === 'admin') {
        // 管理员可以看到所有文章（包括草稿）
        where = {}
      } else if (currentUser) {
        // 普通用户：可以看到自己有权访问的已发布文章
        where = {
          published: true,
          OR: [
            { visibility: 'public' },
            { visibility: 'login' }
          ]
        }
      } else {
        // 未登录：只能看公开已发布的文章
        where = { published: true, visibility: 'public' }
      }
    }

    const [posts, total] = await Promise.all([
      db.post.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      db.post.count({ where }),
    ])

    return NextResponse.json({
      posts,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    console.error('Error fetching posts:', error)
    return NextResponse.json({ error: '获取文章失败' }, { status: 500 })
  }
}

// POST - 创建文章（仅管理员）
export async function POST(request: Request) {
  try {
    const currentUser = await getCurrentUser()
    
    if (!currentUser || currentUser.role !== 'admin') {
      return NextResponse.json({ error: '权限不足，请先登录管理员账户' }, { status: 403 })
    }
    
    const body = await request.json()
    const { title, slug, content, excerpt, coverImage, tags, published, visibility } = body

    if (!title || !slug) {
      return NextResponse.json({ error: '标题和别名不能为空' }, { status: 400 })
    }

    // 检查 slug 是否已存在
    const existingPost = await db.post.findUnique({ where: { slug } })
    if (existingPost) {
      return NextResponse.json({ error: '该别名已存在' }, { status: 400 })
    }

    const post = await db.post.create({
      data: {
        title,
        slug,
        content: content || '',
        excerpt,
        coverImage,
        tags,
        published: published || false,
        visibility: visibility || 'public',
      },
    })

    return NextResponse.json(post, { status: 201 })
  } catch (error) {
    console.error('Error creating post:', error)
    return NextResponse.json({ error: '创建文章失败' }, { status: 500 })
  }
}
