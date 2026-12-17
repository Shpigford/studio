import { X } from "lucide-react"
import { Link } from "react-router-dom"
import { isImageTool } from "@/images/tools"
import { tools, type Editor } from "@/tools/registry"

export function EditorGuide({ editor }: { editor: Editor }) {
  const related = tools.find(tool => tool.id === editor.related)!
  return (
    <section id="editor-guide" key={editor.id} popover="auto" aria-labelledby="guide-name"
      className="m-auto max-h-[90svh] w-[min(420px,92vw)] overflow-y-auto rounded-lg border border-border-control bg-sidebar p-5 text-[15px] leading-relaxed text-text-secondary shadow-xl backdrop:bg-black/60">
      <div className="flex items-center justify-between pb-4 text-text-primary">
        <strong className="font-medium">{editor.name} guide</strong>
        <button type="button" popoverTarget="editor-guide" popoverTargetAction="hide" aria-label="Close guide" className="cursor-pointer p-1"><X size={18} /></button>
      </div>
      <img loading="lazy" src={`/${editor.id}.jpg`} alt={editor.example} className="aspect-[2/1] w-full rounded-md object-cover" />
      <h1 id="guide-name" className="mt-5 text-[22px] leading-tight font-semibold tracking-tight text-white">{editor.title}</h1>
      <p className="mt-2">{editor.description}</p>
      <h2 className="mt-4 font-medium text-white">Try this</h2>
      <p>{editor.tip}</p>
      <noscript>Enable JavaScript to make your own design.</noscript>
      <div className="mt-5 grid gap-2 border-t border-border-control pt-4 text-text-primary [&_a:hover]:underline">
        {isImageTool(editor.id)
          ? <a href={`/docs/${editor.id}`}>{editor.name} API examples and controls →</a>
          : <p>{editor.name} runs in the browser. <a href="/docs" className="underline">See which editors support the API</a>.</p>}
        <Link to={`/${related.id}`}>Explore {related.name} →</Link>
      </div>
    </section>
  )
}
