'use client'

import { useEffect, useRef } from 'react'
import dynamic from 'next/dynamic'

// 动态导入ReactMarkdown，禁用SSR
const ReactMarkdown = dynamic(
  () => import('react-markdown').then((mod) => mod.default),
  { ssr: false, loading: () => <div className="animate-pulse bg-muted rounded h-32" /> }
)

// MathJax 类型声明
declare global {
  interface Window {
    MathJax?: {
      typesetPromise?: (elements?: HTMLElement[]) => Promise<void>
      typeset?: () => void
      startup?: {
        promise?: Promise<void>
      }
      isReady?: boolean
    }
  }
}

interface MarkdownRendererProps {
  content: string
}

export default function MarkdownRenderer({ content }: MarkdownRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mathJaxTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // 渲染 MathJax
  useEffect(() => {
    if (!containerRef.current || !content) return

    // 清除之前的定时器
    if (mathJaxTimeoutRef.current) {
      clearTimeout(mathJaxTimeoutRef.current)
    }

    // 延迟渲染 MathJax，确保 DOM 已更新
    const renderMathJax = () => {
      if (window.MathJax?.typesetPromise && containerRef.current) {
        window.MathJax.typesetPromise([containerRef.current]).catch((err) =>
          console.log('MathJax typeset failed:', err)
        )
      }
    }

    // 如果 MathJax 已加载，直接渲染
    if (window.MathJax?.typesetPromise) {
      // 使用多个延迟确保 DOM 已更新
      mathJaxTimeoutRef.current = setTimeout(renderMathJax, 100)
    } else {
      // 等待 MathJax 加载
      const checkMathJax = (retries = 0) => {
        if (window.MathJax?.typesetPromise) {
          renderMathJax()
        } else if (retries < 50) {
          mathJaxTimeoutRef.current = setTimeout(() => checkMathJax(retries + 1), 100)
        }
      }
      mathJaxTimeoutRef.current = setTimeout(() => checkMathJax(), 100)
    }

    return () => {
      if (mathJaxTimeoutRef.current) {
        clearTimeout(mathJaxTimeoutRef.current)
      }
    }
  }, [content])

  return (
    <div ref={containerRef} className="markdown-body prose prose-slate dark:prose-invert max-w-none">
      <ReactMarkdown
        components={{
          pre: ({ children }) => <pre className="overflow-x-auto p-4 rounded-lg bg-muted">{children}</pre>,
          code: ({ className, children, ...props }) => {
            const isInline = !className
            return isInline ? (
              <code className="px-1.5 py-0.5 rounded bg-muted text-sm" {...props}>{children}</code>
            ) : (
              <code className={className} {...props}>{children}</code>
            )
          },
          h1: ({ children }) => <h1 className="text-3xl font-bold mt-6 mb-4">{children}</h1>,
          h2: ({ children }) => <h2 className="text-2xl font-semibold mt-5 mb-3">{children}</h2>,
          h3: ({ children }) => <h3 className="text-xl font-medium mt-4 mb-2">{children}</h3>,
          h4: ({ children }) => <h4 className="text-lg font-medium mt-3 mb-2">{children}</h4>,
          p: ({ children }) => <p className="my-3 leading-relaxed">{children}</p>,
          ul: ({ children }) => <ul className="list-disc pl-6 my-3 space-y-1">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-6 my-3 space-y-1">{children}</ol>,
          li: ({ children }) => <li className="my-1">{children}</li>,
          blockquote: ({ children }) => <blockquote className="border-l-4 border-primary pl-4 italic my-4 text-muted-foreground">{children}</blockquote>,
          a: ({ href, children }) => <a href={href} className="text-primary hover:underline" target="_blank" rel="noopener noreferrer">{children}</a>,
          img: ({ src, alt }) => <img src={src} alt={alt} className="max-w-full h-auto rounded-lg my-4" />,
          table: ({ children }) => (
            <div className="overflow-x-auto my-4">
              <table className="min-w-full border-collapse border border-border">{children}</table>
            </div>
          ),
          th: ({ children }) => <th className="border border-border px-4 py-2 bg-muted font-medium text-left">{children}</th>,
          td: ({ children }) => <td className="border border-border px-4 py-2">{children}</td>,
          hr: () => <hr className="my-6 border-border" />,
          // 保留数学公式的原始内容，让 MathJax 处理
          div: ({ children, className }) => <div className={className}>{children}</div>,
          span: ({ children, className }) => <span className={className}>{children}</span>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}
