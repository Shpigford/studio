import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { X, Bookmark } from 'lucide-react'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { tools } from '@/tools/registry'
import {
  getSavedDesigns,
  getDesignImage,
  deleteDesign,
  renameDesign,
  type SavedDesign,
} from '@/lib/saved-designs'
import { setSourceImage } from '@/lib/source-image'
import { shortcutActions } from '@/lib/shortcut-actions'

function timeAgo(ts: number): string {
  const seconds = Math.floor((Date.now() - ts) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

function DesignName({ design, onRename }: { design: SavedDesign; onRename: (name: string) => void }) {
  const [editing, setEditing] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (editing) inputRef.current?.select()
  }, [editing])

  if (editing) {
    return (
      <input
        ref={inputRef}
        defaultValue={design.name}
        aria-label="Rename design"
        className="w-full bg-transparent text-sm text-text-primary outline-none"
        onBlur={(e) => {
          const val = e.target.value.trim()
          if (val && val !== design.name) onRename(val)
          setEditing(false)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
          if (e.key === 'Escape') setEditing(false)
        }}
        autoFocus
      />
    )
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        setEditing(true)
      }}
      className="block w-full cursor-text truncate text-left text-sm text-text-primary hover:text-white"
    >
      {design.name}
    </button>
  )
}

interface SavedDesignsPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function SavedDesignsPanel({ open, onOpenChange }: SavedDesignsPanelProps) {
  const [designs, setDesigns] = useState<SavedDesign[]>([])
  const [filter, setFilter] = useState<string | null>(null)
  const navigate = useNavigate()
  const loadId = useRef(0)

  const loadDesigns = () => {
    getSavedDesigns().then(setDesigns)
  }

  useEffect(() => {
    if (open) loadDesigns()
    return () => { loadId.current++ }
  }, [open])

  // Refresh when a new design is saved
  useEffect(() => {
    const handler = () => {
      if (open) loadDesigns()
    }
    window.addEventListener('studio:designs-changed', handler)
    return () => window.removeEventListener('studio:designs-changed', handler)
  }, [open])

  const filtered = filter ? designs.filter((d) => d.toolId === filter) : designs

  // Get unique tool IDs that have saved designs
  const toolIds = [...new Set(designs.map((d) => d.toolId))]

  const handleLoad = async (design: SavedDesign) => {
    const id = ++loadId.current
    const image = design.sourceKey ? await getDesignImage(design.id) : null
    if (id !== loadId.current || (design.sourceKey && !image)) return
    localStorage.setItem(`studio:${design.toolId}`, JSON.stringify(design.settings))
    setSourceImage(design.toolId, image ?? null)
    window.dispatchEvent(
      new CustomEvent('studio:settings-loaded', { detail: { key: `studio:${design.toolId}` } }),
    )
    navigate(`/${design.toolId}`)
    onOpenChange(false)
  }

  const handleDelete = async (id: string) => {
    await deleteDesign(id)
    setDesigns((prev) => prev.filter((d) => d.id !== id))
  }

  const handleRename = async (id: string, name: string) => {
    await renameDesign(id, name)
    setDesigns((prev) => prev.map((d) => (d.id === id ? { ...d, name } : d)))
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" aria-describedby={undefined} className="gap-0 border-border-control bg-sidebar p-0 shadow-none outline-none">
        <SheetHeader className="h-header shrink-0 justify-center border-b border-border-control px-4 py-0">
          <SheetTitle className="text-[15px] font-medium text-white">
            Saved designs
            {designs.length > 0 && <span className="ml-2 font-mono text-xs font-normal tabular-nums text-text-secondary">{designs.length}</span>}
          </SheetTitle>
        </SheetHeader>

        {/* Filter pills */}
        {toolIds.length > 1 && (
          <div className="scrollbar-none flex shrink-0 gap-0.5 overflow-x-auto border-b border-border-control px-4 py-2.5">
            <button
              type="button"
              onClick={() => setFilter(null)}
              className={`h-7 shrink-0 cursor-pointer rounded-[3px] px-2.5 text-sm font-medium ${
                filter === null
                  ? 'bg-surface-raised text-white'
                  : 'text-text-secondary hover:text-white'
              }`}
            >
              All
            </button>
            {toolIds.map((id) => {
              const tool = tools.find((t) => t.id === id)
              return (
                <button
                  type="button"
                  key={id}
                  onClick={() => setFilter(filter === id ? null : id)}
                  className={`h-7 shrink-0 cursor-pointer rounded-[3px] px-2.5 text-sm font-medium ${
                    filter === id
                      ? 'bg-surface-raised text-white'
                      : 'text-text-secondary hover:text-white'
                  }`}
                >
                  {tool?.name ?? id}
                </button>
              )
            })}
          </div>
        )}

        {/* Grid */}
        <div className="scrollbar-thin flex-1 overflow-y-auto p-4">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center">
              <Bookmark className="size-5 text-text-secondary" />
              <p className="max-w-56 text-sm text-text-secondary">
                {designs.length === 0
                  ? 'No saved designs yet. Press S in an editor to keep the design on screen.'
                  : 'No designs for this filter.'}
              </p>
              {designs.length === 0 && shortcutActions.save && (
                <button
                  type="button"
                  onClick={() => shortcutActions.save?.()}
                  className="h-8 cursor-pointer rounded-md border border-border-edge px-3 text-sm font-medium text-text-primary hover:border-border-hover"
                >
                  Save this design
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-x-2 gap-y-4">
              {filtered.map((design) => {
                const tool = tools.find((t) => t.id === design.toolId)
                return (
                  <div
                    key={design.id}
                    className="group cursor-pointer"
                    onClick={() => handleLoad(design)}
                  >
                    {/* Thumbnail */}
                    <div className="relative overflow-hidden rounded-md outline-white group-hover:outline-2 group-hover:outline-offset-2">
                      <img
                        src={design.thumbnail}
                        alt={design.name}
                        className="aspect-square w-full object-cover"
                        draggable={false}
                      />
                      <button
                        type="button"
                        aria-label="Delete design"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDelete(design.id)
                        }}
                        className="absolute top-1 right-1 flex h-6 w-6 cursor-pointer items-center justify-center rounded bg-black/70 text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 max-md:opacity-100"
                      >
                        <X className="size-4 shrink-0" />
                      </button>
                    </div>
                    {/* Info */}
                    <div className="mt-2">
                      <DesignName
                        design={design}
                        onRename={(name) => handleRename(design.id, name)}
                      />
                      <div className="truncate text-xs text-text-secondary">
                        {tool?.name ?? design.toolId} &middot; {timeAgo(design.createdAt)}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
