import { db } from '@/lib/db'
import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'

// GET - 获取单篇文章
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const currentUser = await getCurrentUser()

    const post = await db.post.findUnique({
      where: { id },
    })

    if (!post) {
      return NextResponse.json({ error: '文章不存在' }, { status: 404 })
    }

    // 检查访问权限
    if (post.visibility === 'admin' && (!currentUser || currentUser.role !== 'admin')) {
      return NextResponse.json({ error: '无权访问此文章' }, { status: 403 })
    }
    
    if (post.visibility === 'login' && !currentUser) {
      return NextResponse.json({ error: '请先登录查看此文章' }, { status: 401 })
    }

    // 增加浏览量
    await db.post.update({
      where: { id },
      data: { viewCount: { increment: 1 } },
    })

    return NextResponse.json(post)
  } catch (error) {
    console.error('Error fetching post:', error)
    return NextResponse.json({ error: '获取文章失败' }, { status: 500 })
  }
}

// PUT - 更新文章（仅管理员）
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await getCurrentUser()
    
    if (!currentUser || currentUser.role !== 'admin') {
      return NextResponse.json({ error: '权限不足，请先登录管理员账户' }, { status: 403 })
    }
    
    const { id } = await params
    const body = await request.json()
    const { title, slug, content, excerpt, coverImage, tags, published, visibility } = body

    // 检查文章是否存在
    const existingPost = await db.post.findUnique({ where: { id } })
    if (!existingPost) {
      return NextResponse.json({ error: '文章不存在' }, { status: 404 })
    }

    // 如果修改了 slug，检查新 slug 是否已被使用
    if (slug && slug !== existingPost.slug) {
      const slugExists = await db.post.findUnique({ where: { slug } })
      if (slugExists) {
        return NextResponse.json({ error: '该别名已存在' }, { status: 400 })
      }
    }

    const post = await db.post.update({
      where: { id },
      data: {
        title: title ?? existingPost.title,
        slug: slug ?? existingPost.slug,
        content: content ?? existingPost.content,
        excerpt: excerpt ?? existingPost.excerpt,
        coverImage: coverImage ?? existingPost.coverImage,
        tags: tags ?? existingPost.tags,
        published: published ?? existingPost.published,
        visibility: visibility ?? existingPost.visibility,
      },
    })

    return NextResponse.json(post)
  } catch (error) {
    console.error('Error updating post:', error)
    return NextResponse.json({ error: '更新文章失败' }, { status: 500 })
  }
}

// DELETE - 删除文章（仅管理员）
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await getCurrentUser()
    
    if (!currentUser || currentUser.role !== 'admin') {
      return NextResponse.json({ error: '权限不足，请先登录管理员账户' }, { status: 403 })
    }
    
    const { id } = await params

    const existingPost = await db.post.findUnique({ where: { id } })
    if (!existingPost) {
      return NextResponse.json({ error: '文章不存在' }, { status: 404 })
    }

    await db.post.delete({ where: { id } })

    return NextResponse.json({ message: '文章已删除' })
  } catch (error) {
    console.error('Error deleting post:', error)
    return NextResponse.json({ error: '删除文章失败' }, { status: 500 })
  }
}
