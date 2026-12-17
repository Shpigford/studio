import { Outlet, useLocation } from "react-router-dom"
import { ToolSwitcher } from "@/components/tool-switcher"
import { useFavicon } from "@/hooks/use-favicon"
import { useKeyboardShortcuts } from "@/hooks/use-keyboard-shortcuts"
import { tools } from "@/tools/registry"
import { EditorGuide } from "./editor-guide"
import { useMobile } from "@/hooks/use-mobile"

// Header on top. Below it, the artwork with the controls on the right, or under the artwork on a phone.
export function AppShell() {
  const toolId = useLocation().pathname.slice(1)
  const editor = tools.find(tool => tool.id === toolId)
  useFavicon(toolId)
  useKeyboardShortcuts()
  const isMobile = useMobile()

  return (
    <div className="flex h-svh flex-col overflow-hidden">
      <ToolSwitcher />
      {editor && <EditorGuide editor={editor} />}
      <div className={`flex min-h-0 flex-1 ${isMobile ? 'flex-col' : ''}`}>
        <Outlet />
      </div>
    </div>
  )
}
