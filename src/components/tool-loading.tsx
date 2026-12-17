export function ToolLoading() {
  return (
    <>
      <div className="order-2 hidden w-sidebar shrink-0 flex-col border-l border-border-control bg-sidebar md:flex" />
      <div className="flex flex-1 items-center justify-center bg-canvas">
        <div className="flex flex-col items-center gap-3">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-text-muted border-t-transparent" />
          <span className="text-xs text-text-muted">Loading</span>
        </div>
      </div>
    </>
  )
}
