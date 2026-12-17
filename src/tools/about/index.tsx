import { Link } from "react-router-dom"

export default function About() {
  return (
    <div className="flex min-h-0 flex-1 overflow-y-auto bg-canvas px-2 py-8">
      <div className="m-auto max-w-md space-y-6 px-6 text-center">
        <h1 className="text-2xl font-[620] tracking-[-0.02em] text-white">random.design</h1>
        <p className="text-[15px] leading-relaxed text-balance text-text-secondary">
          random.design is a collection of nine free generative art editors.
          Start in your browser or generate images from code. No account required.
        </p>
        <p className="text-[15px] leading-relaxed text-balance text-text-secondary">
          Saved designs stay in this browser. Sharing a recipe puts its settings in the link.
          Choose Host PNG to publish a static image anyone with the URL can view.
        </p>
        <p className="text-[15px] leading-relaxed text-balance text-text-secondary">
          The <a className="underline" href="/docs">image API</a> supports Blocks, Dither,
          Gradients, Organic, Plotter and Topo. ASCII, Lines and Marble run in the browser.
        </p>
        <div className="space-y-3 text-left text-sm text-text-secondary">
          <div className="flex justify-between border-b border-border-control pb-2">
            <Link to="/" className="text-text-primary hover:text-white">All editors</Link>
            <Link to="/developers" className="text-text-primary hover:text-white">API, MCP and CLI</Link>
          </div>
          <div className="flex justify-between border-b border-border-control pb-2">
            <span>GitHub</span>
            <a href="https://github.com/Shpigford/studio" target="_blank" rel="noopener noreferrer" className="text-text-primary hover:text-white">Shpigford/studio</a>
          </div>
          <div className="flex justify-between border-b border-border-control pb-2">
            <span>X</span>
            <a href="https://x.com/Shpigford" target="_blank" rel="noopener noreferrer" className="text-text-primary hover:text-white">@Shpigford</a>
          </div>
        </div>
      </div>
    </div>
  )
}
