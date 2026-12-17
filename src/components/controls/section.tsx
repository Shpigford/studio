import { useState } from "react"
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from "@/components/ui/collapsible"

interface SectionProps {
  title: string
  children: React.ReactNode
  defaultOpen?: boolean
}

export function Section({ title, children, defaultOpen = true }: SectionProps) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="border-t border-border-control first:border-t-0">
      <CollapsibleTrigger className="flex h-11 w-full cursor-pointer items-center justify-between text-sm font-medium text-text-primary select-none">
        {title}
        <svg
          width="10"
          height="6"
          viewBox="0 0 10 6"
          fill="none"
          className="shrink-0 text-text-secondary transition-transform duration-150"
          style={{ transform: open ? "rotate(0deg)" : "rotate(-90deg)" }}
        >
          <path
            d="M1 1L5 5L9 1"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="flex flex-col gap-3 pb-4">
          {children}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}
