import React, { useRef, useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useMobile } from '@/hooks/use-mobile'
import { shortcutActions } from '@/lib/shortcut-actions'
import { saveDesign } from '@/lib/saved-designs'
import { copyImageToClipboard, nativeShare, canNativeShare } from '@/lib/share'
import { ImageLinks } from './image-links'
import { Kbd } from '@/components/ui/kbd'
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover'
import { Bookmark, Image, Link, Share, Share2 } from 'lucide-react'

interface SidebarProps {
  children: React.ReactNode
  footer?: React.ReactNode
}

// Save and Share sit under the editor's own buttons and stay quieter than them.
const quietButton = "flex h-8 max-md:h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md text-sm whitespace-nowrap text-text-secondary hover:bg-white/5 hover:text-white"

function SaveDesignButton() {
  const [label, setLabel] = useState<string | null>(null)
  const toolId = useLocation().pathname.slice(1)

  useEffect(() => {
    shortcutActions.save = () => {
      const canvas = document.querySelector('canvas') as HTMLCanvasElement | null
      if (!canvas || !toolId) return
      const settings = shortcutActions.getSettings?.()
      if (!settings) return
      saveDesign(toolId, settings, canvas).then((result) => {
        setLabel(result === 'empty' ? 'Nothing to save' : result ? 'Saved' : 'Already saved')
        setTimeout(() => setLabel(null), 1500)
        if (!result || result === 'empty') return
        window.dispatchEvent(new CustomEvent('studio:designs-changed'))
      })
    }
    return () => {
      shortcutActions.save = null
    }
  }, [toolId])

  return (
    <button
      type="button"
      onClick={() => shortcutActions.save?.()}
      className={quietButton}
    >
      {label ?? <><Bookmark size={14} /> Save design <Kbd className="ml-0">S</Kbd></>}
    </button>
  )
}

function ShareButton() {
  const [status, setStatus] = useState<'idle' | 'copied-image' | 'copied-link' | 'shared' | 'failed'>('idle')
  const [open, setOpen] = useState(false)
  const toolId = useLocation().pathname.slice(1)

  useEffect(() => {
    function onLinkCopied() {
      setStatus('copied-link')
      setTimeout(() => setStatus('idle'), 1500)
    }
    window.addEventListener('studio:link-copied', onLinkCopied)
    return () => window.removeEventListener('studio:link-copied', onLinkCopied)
  }, [])

  useEffect(() => {
    shortcutActions.copyImage = () => {
      const canvas = document.querySelector('canvas') as HTMLCanvasElement | null
      if (!canvas) return
      copyImageToClipboard(canvas).then((ok) => {
        setStatus(ok ? 'copied-image' : 'failed')
        setTimeout(() => setStatus('idle'), 1500)
      })
    }
    return () => { shortcutActions.copyImage = null }
  }, [])

  const handleCopyImage = () => {
    shortcutActions.copyImage?.()
    setTimeout(() => setOpen(false), 800)
  }

  const handleCopyLink = () => {
    shortcutActions.copyLink?.()
    setTimeout(() => setOpen(false), 800)
  }

  const handleNativeShare = () => {
    const canvas = document.querySelector('canvas') as HTMLCanvasElement | null
    if (!canvas) return
    nativeShare(canvas, toolId || 'design').then((ok) => {
      if (ok) {
        setStatus('shared')
        setTimeout(() => setStatus('idle'), 1500)
      }
    })
    setOpen(false)
  }

  const itemClass = "flex h-9 max-md:h-11 w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 text-sm font-medium text-text-primary hover:bg-white/10 active:bg-white/15 focus-visible:-outline-offset-2 disabled:pointer-events-none disabled:opacity-50"

  const label =
    status === 'copied-image' ? 'Image copied' :
    status === 'copied-link' ? 'Link copied' :
    status === 'shared' ? 'Shared' :
    status === 'failed' ? 'Couldn’t copy' : null

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className={quietButton + " data-[state=open]:bg-white/10 data-[state=open]:text-white"}>
          {label ?? <><Share size={14} /> Share</>}
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" aria-label="Share" className="w-70 max-w-[calc(100vw-2rem)] max-h-[var(--radix-popover-content-available-height)] overflow-auto p-1.5 shadow-xl shadow-black/40">
        <button type="button" onClick={handleCopyImage} className={itemClass}>
          <Image className="size-4 shrink-0" /> Copy image
        </button>
        <button type="button" onClick={handleCopyLink} className={itemClass}>
          <Link className="size-4 shrink-0" /> Copy link <Kbd>C</Kbd>
        </button>
        {canNativeShare() && (
          <button type="button" onClick={handleNativeShare} className={itemClass}>
            <Share2 className="size-4 shrink-0" /> Share…
          </button>
        )}
        <ImageLinks tool={toolId} itemClass={itemClass} />
      </PopoverContent>
    </Popover>
  )
}

function SidebarInner({ children, footer }: SidebarProps) {
  return (
    <>
      {/* The header already names the editor, so its heading stays for screen readers only. Sections space themselves, so a wrapper around them needs no gap. */}
      <div className="scrollbar-thin flex-1 overflow-y-auto px-4 [&>h2:first-child]:sr-only [&>h2:first-child+*]:border-t-0 [&>div:not([data-state])]:gap-0!">
        {children}
      </div>
      {footer && (
        <div className="shrink-0 border-t border-border-control px-4 pt-4">
          {footer}
        </div>
      )}
      <div className="shrink-0 px-4 pt-1.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="flex gap-1.5">
          <SaveDesignButton />
          <ShareButton />
        </div>
      </div>
    </>
  )
}

function MobileDrawer({ children, footer }: SidebarProps) {
  const sidebarRef = useRef<HTMLElement>(null)
  const dragging = useRef(false)
  const startY = useRef(0)
  const startHeight = useRef(0)
  const [, forceRender] = useState(0)

  // Set initial height on mount
  useEffect(() => {
    const sidebar = sidebarRef.current
    if (sidebar && !sidebar.style.height) {
      sidebar.style.height = '50vh'
    }
  }, [])

  const onStart = useCallback((clientY: number) => {
    const sidebar = sidebarRef.current
    if (!sidebar) return
    dragging.current = true
    startY.current = clientY
    startHeight.current = sidebar.offsetHeight
    sidebar.style.transition = 'none'
    document.body.style.userSelect = 'none'
  }, [])

  const onMove = useCallback((clientY: number) => {
    if (!dragging.current) return
    const sidebar = sidebarRef.current
    if (!sidebar) return
    const delta = startY.current - clientY
    const vh = window.innerHeight
    const newHeight = Math.min(Math.max(startHeight.current + delta, 80), vh * 0.85)
    sidebar.style.height = newHeight + 'px'
  }, [])

  const onEnd = useCallback(() => {
    if (!dragging.current) return
    dragging.current = false
    const sidebar = sidebarRef.current
    if (sidebar) sidebar.style.transition = ''
    document.body.style.userSelect = ''
    forceRender((v) => v + 1)
  }, [])

  useEffect(() => {
    const handleTouchMove = (e: TouchEvent) => {
      if (dragging.current) onMove(e.touches[0].clientY)
    }
    const handleMouseMove = (e: MouseEvent) => onMove(e.clientY)
    const handleEnd = () => onEnd()

    window.addEventListener('touchmove', handleTouchMove, { passive: false })
    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('touchend', handleEnd)
    window.addEventListener('mouseup', handleEnd)
    return () => {
      window.removeEventListener('touchmove', handleTouchMove)
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('touchend', handleEnd)
      window.removeEventListener('mouseup', handleEnd)
    }
  }, [onMove, onEnd])

  return (
    <aside
      ref={sidebarRef}
      className="order-2 flex w-full shrink-0 flex-col border-t border-border-control bg-sidebar md:order-none"
      style={{ minHeight: 80, maxHeight: '85vh' }}
    >
      {/* Drag handle */}
      <div
        className="flex cursor-grab touch-none items-center justify-center py-2.5 active:cursor-grabbing [&:active_.drag-bar]:bg-[#888]"
        onTouchStart={(e) => onStart(e.touches[0].clientY)}
        onMouseDown={(e) => onStart(e.clientY)}
      >
        <div className="drag-bar h-1 w-9 rounded-full bg-[#555]" />
      </div>
      <SidebarInner footer={footer}>{children}</SidebarInner>
    </aside>
  )
}

export function Sidebar({ children, footer }: SidebarProps) {
  const isMobile = useMobile()

  if (!isMobile) {
    return (
      <aside className="order-2 flex w-sidebar shrink-0 flex-col border-l border-border-control bg-sidebar">
        <SidebarInner footer={footer}>{children}</SidebarInner>
      </aside>
    )
  }

  return <MobileDrawer footer={footer}>{children}</MobileDrawer>
}
