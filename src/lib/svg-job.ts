import { generateBlocksSvg } from '@/tools/blocks/svg'
import { generateDitherSvg } from '@/tools/dither/svg'
import { generateOrganicSvg } from '@/tools/organic/svg'
import { generatePlotterSvg } from '@/tools/plotter/svg'
import { generateTopoSvg } from '@/tools/topo/svg'

export type SvgJob =
  | { tool: 'blocks'; args: Parameters<typeof generateBlocksSvg> }
  | { tool: 'dither'; args: Parameters<typeof generateDitherSvg> }
  | { tool: 'organic'; args: Parameters<typeof generateOrganicSvg> }
  | { tool: 'plotter'; args: Parameters<typeof generatePlotterSvg> }
  | { tool: 'topo'; args: Parameters<typeof generateTopoSvg> }

export function renderSvg(job: SvgJob) {
  switch (job.tool) {
    case 'blocks': return generateBlocksSvg(...job.args)
    case 'dither': return generateDitherSvg(...job.args)
    case 'organic': return generateOrganicSvg(...job.args)
    case 'plotter': return generatePlotterSvg(...job.args)
    case 'topo': return generateTopoSvg(...job.args)
  }
}
