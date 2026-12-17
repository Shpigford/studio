interface ButtonRowProps {
  children: React.ReactNode
}

export function ButtonRow({ children }: ButtonRowProps) {
  return (
    // Two buttons share a row when both fit. A longer one takes a full row.
    <div className="flex flex-wrap gap-1.5 *:w-auto! *:min-w-[calc(50%-3px)] *:flex-auto *:whitespace-nowrap max-md:*:h-10">
      {children}
    </div>
  )
}
