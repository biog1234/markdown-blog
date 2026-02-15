import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { hashPassword } from '@/lib/auth'
import { Prisma } from '@prisma/client'

// 检查数据库表是否存在
async function checkDatabaseConnection() {
  try {
    // 尝试查询用户表来检查是否存在
    await db.user.count()
    return { success: true, message: '数据库连接正常' }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2021') {
        return {
          success: false,
          message: '数据库表不存在，请先运行数据库初始化命令',
          instructions: [
            '请在项目目录下运行以下命令初始化数据库：',
            '',
            '  npx prisma generate',
            '  npx prisma db push',
            '',
            '或者重新运行安装脚本：',
            '  ./install.sh  (Linux/macOS)',
            '  install.bat   (Windows)'
          ]
        }
      }
    }
    return {
      success: false,
      message: '数据库连接失败: ' + (error instanceof Error ? error.message : String(error))
    }
  }
}

// 初始化默认管理员账户
export async function POST() {
  try {
    // 首先检查数据库是否可用
    const dbCheck = await checkDatabaseConnection()
    if (!dbCheck.success) {
      return NextResponse.json({
        error: '数据库未初始化',
        details: dbCheck.message,
        instructions: dbCheck.instructions
      }, { status: 503 })
    }

    // 检查是否已存在admin用户
    const existingAdmin = await db.user.findUnique({
      where: { username: 'admin' }
    })

    if (existingAdmin) {
      // 确保 role 是 admin
      if (existingAdmin.role !== 'admin') {
        const updated = await db.user.update({
          where: { id: existingAdmin.id },
          data: { role: 'admin' },
          select: { id: true, username: true, role: true }
        })
        console.log('Admin role fixed:', updated)
        return NextResponse.json({
          message: 'Admin用户角色已修复',
          user: updated
        })
      }

      return NextResponse.json({
        message: 'Admin用户已存在',
        user: { id: existingAdmin.id, username: existingAdmin.username, role: existingAdmin.role }
      })
    }

    // 创建默认admin用户
    const admin = await db.user.create({
      data: {
        username: 'admin',
        password: hashPassword('admin'),
        role: 'admin'
      },
      select: {
        id: true,
        username: true,
        role: true
      }
    })

    console.log('Admin user created:', admin)

    return NextResponse.json({
      message: 'Admin用户创建成功',
      user: admin
    })
  } catch (error) {
    console.error('Init admin error:', error)

    // 检查是否是表不存在的错误
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2021') {
      return NextResponse.json({
        error: '数据库表不存在',
        details: '请运行 npx prisma db push 初始化数据库',
        instructions: [
          '请在项目目录下运行：',
          '  npx prisma generate',
          '  npx prisma db push'
        ]
      }, { status: 503 })
    }

    return NextResponse.json({
      error: '初始化失败: ' + (error instanceof Error ? error.message : String(error))
    }, { status: 500 })
  }
}

// 检查初始化状态
export async function GET() {
  try {
    // 首先检查数据库是否可用
    const dbCheck = await checkDatabaseConnection()
    if (!dbCheck.success) {
      return NextResponse.json({
        initialized: false,
        databaseReady: false,
        error: dbCheck.message,
        instructions: dbCheck.instructions
      }, { status: 503 })
    }

    const adminExists = await db.user.findUnique({
      where: { username: 'admin' }
    })

    return NextResponse.json({
      initialized: !!adminExists,
      databaseReady: true,
      adminRole: adminExists?.role,
      message: adminExists ? '系统已初始化' : '系统未初始化，请调用POST /api/init初始化'
    })
  } catch (error) {
    console.error('Check init error:', error)
    return NextResponse.json({
      initialized: false,
      databaseReady: false,
      error: '检查失败: ' + (error instanceof Error ? error.message : String(error))
    }, { status: 500 })
  }
}
