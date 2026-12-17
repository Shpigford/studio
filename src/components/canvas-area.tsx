import { forwardRef } from "react"

const CanvasArea = forwardRef<HTMLDivElement, React.ComponentProps<"div">>(
  ({ children, className, ...props }, ref) => (
    <div
      data-artwork
      ref={ref}
      className={`flex min-h-0 min-w-0 flex-1 items-center justify-center bg-canvas p-3 md:p-5 order-1 md:order-none overflow-hidden [&_canvas]:!max-w-full [&_canvas]:!max-h-full [&_canvas]:!w-auto [&_canvas]:!h-auto ${className ?? ''}`}
      {...props}
    >
      {children}
    </div>
  )
)
CanvasArea.displayName = "CanvasArea"

export { CanvasArea }
