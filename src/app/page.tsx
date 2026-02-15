'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Plus,
  Edit,
  Trash2,
  Eye,
  Download,
  Settings,
  Users,
  FileText,
  LogOut,
  LogIn,
  Menu,
  X,
  ChevronLeft,
  Printer,
  MoreVertical,
  Home,
  Lock,
  Globe,
  UserCheck,
  AlertCircle,
} from 'lucide-react'
import MarkdownRenderer from '@/components/markdown-renderer'

// Types
interface User {
  id: string
  username: string
  role: string
  createdAt: string
}

interface Post {
  id: string
  title: string
  slug: string
  content: string
  excerpt?: string
  coverImage?: string
  tags?: string
  published: boolean
  visibility: string
  viewCount: number
  createdAt: string
  updatedAt: string
}

interface Settings {
  siteName: string
  siteDescription: string
  footerText: string
  authorName: string
  authorAvatar: string
  authorBio: string
  authorEmail: string
  authorGithub: string
  announcementTitle: string
  announcementContent: string
  announcementEnabled: string
}

interface AuthUser {
  id: string
  username: string
  role: string
}

// 简化的摘要渲染组件 - 不处理数学公式，让 MathJax 自动处理
function ExcerptRenderer({ content }: { content: string }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [rendered, setRendered] = useState<React.ReactNode>(null)

  useEffect(() => {
    const renderExcerpt = async () => {
      try {
        const ReactMarkdown = (await import('react-markdown')).default
        
        // 简化的渲染配置，保留数学公式原始格式让 MathJax 处理
        setRendered(
          <ReactMarkdown
            components={{
              // 禁用块级元素，只保留行内元素
              p: ({ children }) => <span>{children}</span>,
              br: () => <span> </span>,
              strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
              em: ({ children }) => <em>{children}</em>,
              code: ({ className, children }) => {
                const isInline = !className
                return isInline ? (
                  <code className="px-1 py-0.5 rounded bg-muted text-xs">{children}</code>
                ) : (
                  <code className="text-xs">{children}</code>
                )
              },
              a: ({ href, children }) => <span className="text-primary">{children}</span>,
              h1: ({ children }) => <span className="font-bold">{children}</span>,
              h2: ({ children }) => <span className="font-semibold">{children}</span>,
              h3: ({ children }) => <span className="font-medium">{children}</span>,
            }}
          >
            {content}
          </ReactMarkdown>
        )
      } catch {
        setRendered(content)
      }
    }
    renderExcerpt()
  }, [content])

  // 内容渲染后触发 MathJax 重新渲染
  useEffect(() => {
    if (rendered && typeof window !== 'undefined') {
      const timer = setTimeout(() => {
        const mathJax = (window as unknown as { MathJax?: { typesetPromise?: (elements?: HTMLElement[]) => Promise<void> } }).MathJax
        if (containerRef.current && mathJax?.typesetPromise) {
          mathJax.typesetPromise([containerRef.current]).catch(() => {})
        }
      }, 100)
      return () => clearTimeout(timer)
    }
  }, [rendered])

  return <span ref={containerRef}>{rendered}</span>
}

// Main App
export default function BlogApp() {
  // State
  const [user, setUser] = useState<AuthUser | null>(null)
  const [posts, setPosts] = useState<Post[]>([])
  const [currentView, setCurrentView] = useState<'blog' | 'post' | 'admin'>('blog')
  const [selectedPost, setSelectedPost] = useState<Post | null>(null)
  const [settings, setSettings] = useState<Settings>({
    siteName: 'Markdown 博客',
    siteDescription: '支持 Markdown & MathJax 数学公式的博客系统',
    footerText: '支持 Markdown & MathJax 数学公式的博客系统',
    authorName: '博主',
    authorAvatar: '/biog_head.jpg',
    authorBio: '这是一个热爱分享的技术博主，专注于人工智能、机器学习和深度学习领域的研究与实践。',
    authorEmail: '',
    authorGithub: '',
    announcementTitle: '公告',
    announcementContent: '',
    announcementEnabled: 'false',
  })
  const [adminTab, setAdminTab] = useState<'posts' | 'users' | 'settings'>('posts')
  const [users, setUsers] = useState<User[]>([])
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [dbError, setDbError] = useState<string[] | null>(null)

  // Dialog states
  const [loginDialogOpen, setLoginDialogOpen] = useState(false)
  const [postDialogOpen, setPostDialogOpen] = useState(false)
  const [userDialogOpen, setUserDialogOpen] = useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)

  // Form states
  const [loginForm, setLoginForm] = useState({ username: '', password: '' })
  const [postForm, setPostForm] = useState({
    title: '',
    slug: '',
    content: '',
    excerpt: '',
    tags: '',
    published: false,
    visibility: 'public',
  })
  const [userForm, setUserForm] = useState({
    username: '',
    password: '',
    role: 'user',
  })
  const [editingPost, setEditingPost] = useState<Post | null>(null)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [deletingItem, setDeletingItem] = useState<{ type: 'post' | 'user'; id: string } | null>(null)
  const [settingsForm, setSettingsForm] = useState(settings)

  // Toast notification
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }

  // API calls
  const fetchPosts = useCallback(async () => {
    try {
      const res = await fetch('/api/posts?published=true')
      const data = await res.json()
      setPosts(data.posts || [])
    } catch (error) {
      console.error('Failed to fetch posts:', error)
    }
  }, [])

  const fetchAllPosts = useCallback(async () => {
    try {
      const res = await fetch('/api/posts')
      const data = await res.json()
      setPosts(data.posts || [])
    } catch (error) {
      console.error('Failed to fetch all posts:', error)
    }
  }, [])

  const fetchUsers = useCallback(async () => {
    try {
      const res = await fetch('/api/users')
      const data = await res.json()
      setUsers(data.users || [])
    } catch (error) {
      console.error('Failed to fetch users:', error)
    }
  }, [])

  // Initialize
  useEffect(() => {
    let mounted = true

    const initialize = async () => {
      // Init app
      try {
        const res = await fetch('/api/init', { method: 'POST' })
        const data = await res.json()
        if (data.instructions && !data.user) {
          // 数据库未初始化
          if (mounted) setDbError(data.instructions)
          return
        }
      } catch (error) {
        console.error('Init error:', error)
      }

      if (!mounted) return

      // Check auth
      try {
        const res = await fetch('/api/auth/me')
        const data = await res.json()
        if (mounted) setUser(data.user || null)
      } catch {
        if (mounted) setUser(null)
      }

      if (!mounted) return

      // Fetch settings
      try {
        const res = await fetch('/api/settings')
        const data = await res.json()
        if (mounted) {
          setSettings(data.settings || settings)
          setSettingsForm(data.settings || settings)
        }
      } catch (error) {
        console.error('Failed to fetch settings:', error)
      }

      if (!mounted) return

      // Fetch posts
      try {
        const res = await fetch('/api/posts?published=true')
        const data = await res.json()
        if (mounted) setPosts(data.posts || [])
      } catch (error) {
        console.error('Failed to fetch posts:', error)
      }
    }

    initialize()

    return () => {
      mounted = false
    }
  }, [])

  // 当视图切换到博客首页时，重新渲染 MathJax
  useEffect(() => {
    if (currentView === 'blog' && settings.announcementEnabled === 'true' && settings.announcementContent) {
      // 延迟触发 MathJax 重新渲染
      const timer = setTimeout(() => {
        if (typeof window !== 'undefined' && window.MathJax?.typesetPromise) {
          const announcementEl = document.querySelector('.announcement-content')
          if (announcementEl) {
            window.MathJax.typesetPromise([announcementEl as HTMLElement]).catch(() => {})
          }
        }
      }, 150)
      return () => clearTimeout(timer)
    }
  }, [currentView, settings.announcementEnabled, settings.announcementContent])

  // 动态更新浏览器标签页标题
  useEffect(() => {
    if (settings.siteName) {
      document.title = settings.siteName
    }
  }, [settings.siteName])

  // Auth functions
  const handleLogin = async () => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginForm),
      })
      const data = await res.json()
      if (res.ok) {
        setUser(data.user)
        setLoginDialogOpen(false)
        setLoginForm({ username: '', password: '' })
        showToast('登录成功！')
        if (currentView === 'admin') {
          fetchAllPosts()
          fetchUsers()
        }
      } else {
        showToast(data.error || '登录失败', 'error')
      }
    } catch (error) {
      showToast('登录失败', 'error')
    }
  }

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
      setUser(null)
      setCurrentView('blog')
      fetchPosts()
      showToast('已登出')
    } catch (error) {
      showToast('登出失败', 'error')
    }
  }

  // Post functions
  const handleSavePost = async () => {
    try {
      const url = editingPost ? `/api/posts/${editingPost.id}` : '/api/posts'
      const method = editingPost ? 'PUT' : 'POST'

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(postForm),
      })
      const data = await res.json()

      if (res.ok) {
        setPostDialogOpen(false)
        setPostForm({ title: '', slug: '', content: '', excerpt: '', tags: '', published: false, visibility: 'public' })
        setEditingPost(null)
        showToast(editingPost ? '文章已更新' : '文章已创建')
        fetchAllPosts()
      } else {
        showToast(data.error || '保存失败', 'error')
      }
    } catch (error) {
      showToast('保存失败', 'error')
    }
  }

  const handleDeletePost = async (id: string) => {
    try {
      const res = await fetch(`/api/posts/${id}`, { method: 'DELETE' })
      if (res.ok) {
        setDeleteDialogOpen(false)
        setDeletingItem(null)
        showToast('文章已删除')
        fetchAllPosts()
      } else {
        const data = await res.json()
        showToast(data.error || '删除失败', 'error')
      }
    } catch (error) {
      showToast('删除失败', 'error')
    }
  }

  // User functions
  const handleSaveUser = async () => {
    try {
      const url = editingUser ? `/api/users/${editingUser.id}` : '/api/users'
      const method = editingUser ? 'PUT' : 'POST'

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userForm),
      })
      const data = await res.json()

      if (res.ok) {
        setUserDialogOpen(false)
        setUserForm({ username: '', password: '', role: 'user' })
        setEditingUser(null)
        showToast(editingUser ? '用户已更新' : '用户已创建')
        fetchUsers()
      } else {
        showToast(data.error || '保存失败', 'error')
      }
    } catch (error) {
      showToast('保存失败', 'error')
    }
  }

  const handleDeleteUser = async (id: string) => {
    try {
      const res = await fetch(`/api/users/${id}`, { method: 'DELETE' })
      if (res.ok) {
        setDeleteDialogOpen(false)
        setDeletingItem(null)
        showToast('用户已删除')
        fetchUsers()
      } else {
        const data = await res.json()
        showToast(data.error || '删除失败', 'error')
      }
    } catch (error) {
      showToast('删除失败', 'error')
    }
  }

  // Settings
  const handleSaveSettings = async () => {
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: settingsForm }),
      })
      if (res.ok) {
        setSettings(settingsForm)
        showToast('设置已保存')
      } else {
        const data = await res.json()
        showToast(data.error || '保存失败', 'error')
      }
    } catch (error) {
      showToast('保存失败', 'error')
    }
  }

  // Navigation
  const goToPost = (post: Post) => {
    setSelectedPost(post)
    setCurrentView('post')
  }

  const goToBlog = () => {
    setCurrentView('blog')
    setSelectedPost(null)
    fetchPosts()
  }

  const goToAdmin = () => {
    setCurrentView('admin')
    fetchAllPosts()
    fetchUsers()
  }

  // Generate slug from title
  const generateSlug = (title: string) => {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
      .replace(/^-|-$/g, '')
  }

  // Download markdown
  const downloadMarkdown = (post: Post) => {
    const blob = new Blob([post.content], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${post.slug}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  // Print post
  const printPost = () => {
    window.print()
  }

  // Get visibility icon
  const getVisibilityIcon = (visibility: string) => {
    switch (visibility) {
      case 'admin':
        return <Lock className="w-4 h-4" />
      case 'login':
        return <UserCheck className="w-4 h-4" />
      default:
        return <Globe className="w-4 h-4" />
    }
  }

  // Get visibility label
  const getVisibilityLabel = (visibility: string) => {
    switch (visibility) {
      case 'admin':
        return '仅管理员'
      case 'login':
        return '登录可见'
      default:
        return '公开'
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>
            <h1
              className="text-xl font-bold cursor-pointer hover:text-primary transition-colors"
              onClick={goToBlog}
            >
              {settings.siteName}
            </h1>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-2">
            <Button variant="ghost" className="btn-interactive" onClick={goToBlog}>
              <Home className="w-4 h-4 mr-2" />
              首页
            </Button>
            {user?.role === 'admin' && (
              <Button variant="ghost" className="btn-interactive" onClick={goToAdmin}>
                <Settings className="w-4 h-4 mr-2" />
                管理
              </Button>
            )}
          </nav>

          {/* User Menu */}
          <div className="flex items-center gap-2">
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon">
                    <MoreVertical className="w-5 h-5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <div className="px-2 py-1.5 text-sm text-muted-foreground">
                    {user.username} ({user.role === 'admin' ? '管理员' : '用户'})
                  </div>
                  <DropdownMenuItem onClick={handleLogout}>
                    <LogOut className="w-4 h-4 mr-2" />
                    登出
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Dialog open={loginDialogOpen} onOpenChange={setLoginDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="ghost">
                    <LogIn className="w-4 h-4 mr-2" />
                    登录
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>登录</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label>用户名</Label>
                      <Input
                        value={loginForm.username}
                        onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
                        placeholder="请输入用户名"
                      />
                    </div>
                    <div>
                      <Label>密码</Label>
                      <Input
                        type="password"
                        value={loginForm.password}
                        onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                        placeholder="请输入密码"
                      />
                    </div>
                    <Button onClick={handleLogin} className="w-full">登录</Button>
                  </div>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>

        {/* Mobile Navigation */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t p-4 space-y-2">
            <Button variant="ghost" className="w-full justify-start" onClick={() => { goToBlog(); setMobileMenuOpen(false); }}>
              <Home className="w-4 h-4 mr-2" />
              首页
            </Button>
            {user?.role === 'admin' && (
              <Button variant="ghost" className="w-full justify-start" onClick={() => { goToAdmin(); setMobileMenuOpen(false); }}>
                <Settings className="w-4 h-4 mr-2" />
                管理
              </Button>
            )}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 container mx-auto px-4 py-6">
        {/* Database Error */}
        {dbError && (
          <div className="max-w-2xl mx-auto mb-8">
            <Card className="border-destructive bg-destructive/5">
              <CardHeader>
                <CardTitle className="text-destructive flex items-center gap-2">
                  <AlertCircle className="w-5 h-5" />
                  数据库未初始化
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 text-sm">
                  {dbError.map((line, i) => (
                    <p key={i} className={line.startsWith('  ') ? 'font-mono bg-muted p-2 rounded' : ''}>
                      {line}
                    </p>
                  ))}
                </div>
                <Button
                  className="mt-4"
                  variant="outline"
                  onClick={() => window.location.reload()}
                >
                  重试
                </Button>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Blog View */}
        {currentView === 'blog' && (
          <div className="flex flex-col lg:flex-row gap-8">
            {/* 左侧博主信息栏 */}
            <aside className="lg:w-72 flex-shrink-0">
              <div className="lg:sticky lg:top-24 space-y-6">
                {/* 博主卡片 */}
                <Card>
                  <CardContent className="pt-6 text-center">
                    {/* 头像 */}
                    <div className="w-24 h-24 mx-auto mb-4 rounded-full overflow-hidden bg-muted">
                      {settings.authorAvatar ? (
                        <img
                          src={settings.authorAvatar}
                          alt={settings.authorName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-3xl font-bold text-muted-foreground">
                          {settings.authorName.charAt(0)}
                        </div>
                      )}
                    </div>
                    {/* 名称 */}
                    <h3 className="text-xl font-bold mb-2">{settings.authorName}</h3>
                    {/* 简介 */}
                    <p className="text-sm text-muted-foreground mb-4">{settings.authorBio}</p>
                    {/* 联系方式 */}
                    <div className="flex justify-center gap-3">
                      {settings.authorEmail && (
                        <a
                          href={`mailto:${settings.authorEmail}`}
                          className="icon-btn text-muted-foreground hover:text-primary"
                          title="邮箱"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <rect width="20" height="16" x="2" y="4" rx="2"/>
                            <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
                          </svg>
                        </a>
                      )}
                      {settings.authorGithub && (
                        <a
                          href={settings.authorGithub}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="icon-btn text-muted-foreground hover:text-primary"
                          title="GitHub"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/>
                            <path d="M9 18c-4.51 2-5-2-7-2"/>
                          </svg>
                        </a>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* 公告栏 */}
                {settings.announcementEnabled === 'true' && settings.announcementContent && (
                  <Card className="border-primary/20 bg-primary/5">
                    <CardHeader>
                      <CardTitle className="text-base flex items-center gap-2">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M12 8V4H8"/>
                          <rect width="16" height="12" x="4" y="8" rx="2"/>
                          <path d="M2 14h2"/>
                          <path d="M20 14h2"/>
                          <path d="M15 13v2"/>
                          <path d="M9 13v2"/>
                        </svg>
                        {settings.announcementTitle || '公告'}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-sm announcement-content">
                        <MarkdownRenderer content={settings.announcementContent} />
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* 网站介绍 */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">关于本站</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">{settings.siteDescription}</p>
                  </CardContent>
                </Card>
              </div>
            </aside>

            {/* 右侧文章列表 */}
            <div className="flex-1 min-w-0">
              {/* 文章列表 - 单列居中 */}
              <div className="max-w-2xl mx-auto space-y-4">
                {posts.map((post) => (
                  <Card
                    key={post.id}
                    className="card-interactive overflow-hidden border-transparent hover:border-primary/20"
                    onClick={() => goToPost(post)}
                  >
                    <div className="flex flex-col sm:flex-row">
                      {/* 封面图 */}
                      {post.coverImage && (
                        <div className="sm:w-48 flex-shrink-0 overflow-hidden">
                          <div className="aspect-video sm:aspect-square bg-muted">
                            <img
                              src={post.coverImage}
                              alt={post.title}
                              className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                            />
                          </div>
                        </div>
                      )}
                      <div className="flex-1 p-4">
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <h3 className="font-semibold text-lg line-clamp-2">{post.title}</h3>
                          {getVisibilityIcon(post.visibility)}
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
                          <span>{new Date(post.createdAt).toLocaleDateString()}</span>
                          <span>·</span>
                          <span className="flex items-center gap-1">
                            <Eye className="w-3 h-3" />
                            {post.viewCount}
                          </span>
                        </div>
                        <div className="text-muted-foreground text-sm line-clamp-2 mb-2">
                          <ExcerptRenderer content={post.excerpt || post.content.slice(0, 200)} />
                        </div>
                        {post.tags && (
                          <div className="flex flex-wrap gap-1">
                            {post.tags.split(',').slice(0, 3).map((tag) => (
                              <Badge key={tag} variant="secondary" className="text-xs badge-interactive">
                                {tag.trim()}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </Card>
                ))}
              </div>

              {posts.length === 0 && (
                <div className="text-center py-12 text-muted-foreground">
                  <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>暂无文章</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Post View */}
        {currentView === 'post' && selectedPost && (
          <div className="max-w-3xl mx-auto">
            <Button variant="ghost" className="mb-4" onClick={goToBlog}>
              <ChevronLeft className="w-4 h-4 mr-2" />
              返回文章列表
            </Button>

            <article className="space-y-6">
              <header className="space-y-4">
                <h1 className="text-3xl font-bold">{selectedPost.title}</h1>
                <div className="flex flex-wrap items-center gap-4 text-muted-foreground">
                  <span>{new Date(selectedPost.createdAt).toLocaleDateString()}</span>
                  <span className="flex items-center gap-1">
                    <Eye className="w-4 h-4" />
                    {selectedPost.viewCount} 次阅读
                  </span>
                  <Badge variant="outline" className="flex items-center gap-1">
                    {getVisibilityIcon(selectedPost.visibility)}
                    {getVisibilityLabel(selectedPost.visibility)}
                  </Badge>
                </div>
                {selectedPost.tags && (
                  <div className="flex flex-wrap gap-2">
                    {selectedPost.tags.split(',').map((tag) => (
                      <Badge key={tag} variant="secondary">
                        {tag.trim()}
                      </Badge>
                    ))}
                  </div>
                )}
              </header>

              <Separator />

              <div className="prose prose-slate dark:prose-invert max-w-none">
                <MarkdownRenderer content={selectedPost.content} />
              </div>

              <Separator />

              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={() => downloadMarkdown(selectedPost)}>
                  <Download className="w-4 h-4 mr-2" />
                  下载 Markdown
                </Button>
                <Button variant="outline" onClick={printPost}>
                  <Printer className="w-4 h-4 mr-2" />
                  打印 / 导出 PDF
                </Button>
              </div>
            </article>
          </div>
        )}

        {/* Admin View */}
        {currentView === 'admin' && user?.role === 'admin' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold">管理后台</h2>
              <Button variant="outline" onClick={goToBlog}>
                返回前台
              </Button>
            </div>

            <Tabs value={adminTab} onValueChange={(v) => setAdminTab(v as typeof adminTab)}>
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="posts">
                  <FileText className="w-4 h-4 mr-2" />
                  文章管理
                </TabsTrigger>
                <TabsTrigger value="users">
                  <Users className="w-4 h-4 mr-2" />
                  用户管理
                </TabsTrigger>
                <TabsTrigger value="settings">
                  <Settings className="w-4 h-4 mr-2" />
                  博客设置
                </TabsTrigger>
              </TabsList>

              {/* Posts Tab */}
              <TabsContent value="posts" className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-lg font-semibold">文章列表</h3>
                  <Dialog open={postDialogOpen} onOpenChange={(open) => {
                    setPostDialogOpen(open)
                    if (!open) {
                      setEditingPost(null)
                      setPostForm({ title: '', slug: '', content: '', excerpt: '', tags: '', published: false, visibility: 'public' })
                    }
                  }}>
                    <DialogTrigger asChild>
                      <Button>
                        <Plus className="w-4 h-4 mr-2" />
                        新建文章
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                      <DialogHeader>
                        <DialogTitle>{editingPost ? '编辑文章' : '新建文章'}</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <Label>标题 <span className="text-destructive">*</span></Label>
                            <Input
                              value={postForm.title}
                              onChange={(e) => {
                                setPostForm({
                                  ...postForm,
                                  title: e.target.value,
                                  slug: editingPost ? postForm.slug : generateSlug(e.target.value)
                                })
                              }}
                              placeholder="请输入文章标题"
                            />
                          </div>
                          <div>
                            <Label>别名 (URL)</Label>
                            <Input
                              value={postForm.slug}
                              onChange={(e) => setPostForm({ ...postForm, slug: e.target.value })}
                              placeholder="article-slug"
                            />
                          </div>
                        </div>
                        <div>
                          <Label>内容 (Markdown) <span className="text-destructive">*</span></Label>
                          <Textarea
                            className="min-h-[200px] font-mono"
                            value={postForm.content}
                            onChange={(e) => setPostForm({ ...postForm, content: e.target.value })}
                            placeholder="# 标题&#10;&#10;文章内容..."
                          />
                        </div>
                        <div>
                          <Label>摘要</Label>
                          <Textarea
                            value={postForm.excerpt}
                            onChange={(e) => setPostForm({ ...postForm, excerpt: e.target.value })}
                            placeholder="文章摘要（可选）"
                          />
                        </div>
                        <div>
                          <Label>标签 (逗号分隔)</Label>
                          <Input
                            value={postForm.tags}
                            onChange={(e) => setPostForm({ ...postForm, tags: e.target.value })}
                            placeholder="技术, 教程, 编程"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="flex items-center space-x-2">
                            <Switch
                              checked={postForm.published}
                              onCheckedChange={(checked) => setPostForm({ ...postForm, published: checked })}
                            />
                            <Label>发布</Label>
                          </div>
                          <div>
                            <Label>可见性</Label>
                            <Select
                              value={postForm.visibility}
                              onValueChange={(value) => setPostForm({ ...postForm, visibility: value })}
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="public">公开</SelectItem>
                                <SelectItem value="login">登录可见</SelectItem>
                                <SelectItem value="admin">仅管理员</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                        <DialogFooter>
                          <Button onClick={handleSavePost}>
                            {editingPost ? '更新' : '创建'}
                          </Button>
                        </DialogFooter>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>

                <Card>
                  <ScrollArea className="h-[500px]">
                    <div className="p-4 space-y-2">
                      {posts.map((post) => (
                        <div
                          key={post.id}
                          className="list-item-interactive flex items-center justify-between p-3 rounded-lg border"
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-medium truncate">{post.title}</span>
                              <Badge variant={post.published ? 'default' : 'secondary'}>
                                {post.published ? '已发布' : '草稿'}
                              </Badge>
                              <Badge variant="outline" className="flex items-center gap-1">
                                {getVisibilityIcon(post.visibility)}
                              </Badge>
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {post.slug} · {new Date(post.createdAt).toLocaleDateString()}
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="btn-interactive"
                              onClick={() => {
                                setEditingPost(post)
                                setPostForm({
                                  title: post.title,
                                  slug: post.slug,
                                  content: post.content,
                                  excerpt: post.excerpt || '',
                                  tags: post.tags || '',
                                  published: post.published,
                                  visibility: post.visibility,
                                })
                                setPostDialogOpen(true)
                              }}
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="btn-interactive"
                              onClick={() => goToPost(post)}
                            >
                              <Eye className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                setDeletingItem({ type: 'post', id: post.id })
                                setDeleteDialogOpen(true)
                              }}
                            >
                              <Trash2 className="w-4 h-4 text-destructive" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </Card>
              </TabsContent>

              {/* Users Tab */}
              <TabsContent value="users" className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-lg font-semibold">用户列表</h3>
                  <Dialog open={userDialogOpen} onOpenChange={(open) => {
                    setUserDialogOpen(open)
                    if (!open) {
                      setEditingUser(null)
                      setUserForm({ username: '', password: '', role: 'user' })
                    }
                  }}>
                    <DialogTrigger asChild>
                      <Button>
                        <Plus className="w-4 h-4 mr-2" />
                        新建用户
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>{editingUser ? '编辑用户' : '新建用户'}</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div>
                          <Label>用户名</Label>
                          <Input
                            value={userForm.username}
                            onChange={(e) => setUserForm({ ...userForm, username: e.target.value })}
                            placeholder="请输入用户名"
                          />
                        </div>
                        <div>
                          <Label>{editingUser ? '新密码 (留空则不修改)' : '密码'}</Label>
                          <Input
                            type="password"
                            value={userForm.password}
                            onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                            placeholder="请输入密码"
                          />
                        </div>
                        <div>
                          <Label>角色</Label>
                          <Select
                            value={userForm.role}
                            onValueChange={(value) => setUserForm({ ...userForm, role: value })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="user">普通用户</SelectItem>
                              <SelectItem value="admin">管理员</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <DialogFooter>
                          <Button onClick={handleSaveUser}>
                            {editingUser ? '更新' : '创建'}
                          </Button>
                        </DialogFooter>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>

                <Card>
                  <div className="p-4 space-y-2">
                    {users.map((u) => (
                      <div
                        key={u.id}
                        className="list-item-interactive flex items-center justify-between p-3 rounded-lg border"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{u.username}</span>
                            <Badge variant={u.role === 'admin' ? 'default' : 'secondary'}>
                              {u.role === 'admin' ? '管理员' : '用户'}
                            </Badge>
                          </div>
                          <div className="text-sm text-muted-foreground">
                            创建于 {new Date(u.createdAt).toLocaleDateString()}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="btn-interactive"
                            onClick={() => {
                              setEditingUser(u)
                              setUserForm({
                                username: u.username,
                                password: '',
                                role: u.role,
                              })
                              setUserDialogOpen(true)
                            }}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          {u.username !== 'admin' && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                setDeletingItem({ type: 'user', id: u.id })
                                setDeleteDialogOpen(true)
                              }}
                            >
                              <Trash2 className="w-4 h-4 text-destructive" />
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </TabsContent>

              {/* Settings Tab */}
              <TabsContent value="settings" className="space-y-4">
                <h3 className="text-lg font-semibold">博客设置</h3>
                
                {/* 网站设置 */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">网站信息</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label>网站名称</Label>
                      <Input
                        value={settingsForm.siteName}
                        onChange={(e) => setSettingsForm({ ...settingsForm, siteName: e.target.value })}
                        placeholder="我的博客"
                      />
                    </div>
                    <div>
                      <Label>网站描述</Label>
                      <Textarea
                        value={settingsForm.siteDescription}
                        onChange={(e) => setSettingsForm({ ...settingsForm, siteDescription: e.target.value })}
                        placeholder="网站简介..."
                      />
                    </div>
                    <div>
                      <Label>页脚文字</Label>
                      <Input
                        value={settingsForm.footerText}
                        onChange={(e) => setSettingsForm({ ...settingsForm, footerText: e.target.value })}
                        placeholder="版权信息"
                      />
                    </div>
                  </CardContent>
                </Card>

                {/* 博主信息 */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">博主信息</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-start gap-4">
                      <div
                        className="w-20 h-20 rounded-full overflow-hidden bg-muted flex-shrink-0 cursor-pointer relative group"
                        onClick={() => document.getElementById('avatar-upload')?.click()}
                      >
                        {settingsForm.authorAvatar ? (
                          <img
                            src={settingsForm.authorAvatar}
                            alt={settingsForm.authorName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-2xl font-bold text-muted-foreground">
                            {settingsForm.authorName.charAt(0) || '?'}
                          </div>
                        )}
                        <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <span className="text-white text-xs">点击上传</span>
                        </div>
                      </div>
                      <input
                        id="avatar-upload"
                        type="file"
                        accept="image/jpeg,image/png,image/gif,image/webp"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0]
                          if (!file) return

                          showToast('正在上传...', 'success')

                          const formData = new FormData()
                          formData.append('file', file)

                          try {
                            const res = await fetch('/api/upload', {
                              method: 'POST',
                              body: formData
                            })
                            const data = await res.json()

                            if (res.ok) {
                              setSettingsForm({ ...settingsForm, authorAvatar: data.url })
                              showToast('头像上传成功')
                            } else {
                              showToast(data.error || '上传失败', 'error')
                            }
                          } catch {
                            showToast('上传失败', 'error')
                          }

                          // 清空 input 以便重复选择同一文件
                          e.target.value = ''
                        }}
                      />
                      <div className="flex-1 space-y-2">
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => document.getElementById('avatar-upload')?.click()}
                          >
                            上传图片
                          </Button>
                          {settingsForm.authorAvatar && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setSettingsForm({ ...settingsForm, authorAvatar: '' })}
                            >
                              清除
                            </Button>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          支持 JPG、PNG、GIF、WebP，最大 5MB
                        </p>
                        <div>
                          <Label className="text-xs text-muted-foreground">或输入图片链接</Label>
                          <Input
                            value={settingsForm.authorAvatar}
                            onChange={(e) => setSettingsForm({ ...settingsForm, authorAvatar: e.target.value })}
                            placeholder="https://example.com/avatar.jpg"
                            className="mt-1"
                          />
                        </div>
                      </div>
                    </div>
                    <div>
                      <Label>博主名称</Label>
                      <Input
                        value={settingsForm.authorName}
                        onChange={(e) => setSettingsForm({ ...settingsForm, authorName: e.target.value })}
                        placeholder="您的名字"
                      />
                    </div>
                    <div>
                      <Label>个人简介</Label>
                      <Textarea
                        value={settingsForm.authorBio}
                        onChange={(e) => setSettingsForm({ ...settingsForm, authorBio: e.target.value })}
                        placeholder="介绍一下自己..."
                        rows={3}
                      />
                    </div>
                    <div>
                      <Label>邮箱</Label>
                      <Input
                        type="email"
                        value={settingsForm.authorEmail}
                        onChange={(e) => setSettingsForm({ ...settingsForm, authorEmail: e.target.value })}
                        placeholder="your@email.com"
                      />
                    </div>
                    <div>
                      <Label>GitHub</Label>
                      <Input
                        value={settingsForm.authorGithub}
                        onChange={(e) => setSettingsForm({ ...settingsForm, authorGithub: e.target.value })}
                        placeholder="https://github.com/yourusername"
                      />
                    </div>
                  </CardContent>
                </Card>

                {/* 公告设置 */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 8V4H8"/>
                        <rect width="16" height="12" x="4" y="8" rx="2"/>
                        <path d="M2 14h2"/>
                        <path d="M20 14h2"/>
                        <path d="M15 13v2"/>
                        <path d="M9 13v2"/>
                      </svg>
                      公告栏
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center space-x-2">
                      <Switch
                        checked={settingsForm.announcementEnabled === 'true'}
                        onCheckedChange={(checked) => setSettingsForm({ ...settingsForm, announcementEnabled: checked ? 'true' : 'false' })}
                      />
                      <Label>显示公告栏</Label>
                    </div>
                    <div>
                      <Label>公告标题</Label>
                      <Input
                        value={settingsForm.announcementTitle}
                        onChange={(e) => setSettingsForm({ ...settingsForm, announcementTitle: e.target.value })}
                        placeholder="公告"
                      />
                    </div>
                    <div>
                      <Label>公告内容 (支持 Markdown)</Label>
                      <Textarea
                        className="min-h-[120px] font-mono"
                        value={settingsForm.announcementContent}
                        onChange={(e) => setSettingsForm({ ...settingsForm, announcementContent: e.target.value })}
                        placeholder="输入公告内容，支持 Markdown 格式..."
                        rows={5}
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        支持 Markdown 语法，例如：**粗体**、*斜体*、[链接](url) 等
                      </p>
                    </div>
                  </CardContent>
                </Card>

                <Button onClick={handleSaveSettings}>保存设置</Button>
              </TabsContent>
            </Tabs>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t py-6 bg-muted/30">
        <div className="container mx-auto px-4 text-center text-muted-foreground">
          <p>{settings.footerText}</p>
        </div>
      </footer>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除</DialogTitle>
          </DialogHeader>
          <p>确定要删除这个{deletingItem?.type === 'post' ? '文章' : '用户'}吗？此操作不可恢复。</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              取消
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (deletingItem) {
                  if (deletingItem.type === 'post') {
                    handleDeletePost(deletingItem.id)
                  } else {
                    handleDeleteUser(deletingItem.id)
                  }
                }
              }}
            >
              删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-50">
          <Alert variant={toast.type === 'error' ? 'destructive' : 'default'}>
            <AlertDescription>{toast.message}</AlertDescription>
          </Alert>
        </div>
      )}

      {/* Print Styles */}
      <style jsx global>{`
        @media print {
          header, footer, .no-print {
            display: none !important;
          }
          main {
            padding: 0 !important;
          }
        }
        /* 公告栏样式 */
        .announcement-content .markdown-body {
          font-size: 0.875rem;
          line-height: 1.5;
        }
        .announcement-content .markdown-body p {
          margin: 0.5rem 0;
        }
        .announcement-content .markdown-body h1,
        .announcement-content .markdown-body h2,
        .announcement-content .markdown-body h3,
        .announcement-content .markdown-body h4 {
          margin-top: 0.75rem;
          margin-bottom: 0.5rem;
          font-size: 1rem;
        }
        .announcement-content .markdown-body ul,
        .announcement-content .markdown-body ol {
          margin: 0.5rem 0;
          padding-left: 1.5rem;
        }
        .announcement-content .markdown-body li {
          margin: 0.25rem 0;
        }
        .announcement-content .markdown-body code {
          font-size: 0.8rem;
        }
      `}</style>
    </div>
  )
}
