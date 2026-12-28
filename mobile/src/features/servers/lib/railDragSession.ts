import { applyRailDrop, computeRailHover, railAnnouncement, resolveRailDrop, sameRailTarget, type RailDragSource, type RailDropTarget, type RailEntryRect } from './serverRailDrop'
import type { RailLayoutItem } from './serverRailLayout'
import { railItemAt } from './railRects'

/** O que está sendo arrastado e onde vai cair se soltar agora. */
export interface RailDrag {
  source: RailDragSource
  target: RailDropTarget | null
}

export interface RailDragDeps {
  items: () => readonly RailLayoutItem[]
  rects: () => RailEntryRect[]
  /** Começou, mudou de alvo ou acabou (null). */
  onChange: (drag: RailDrag | null) => void
  onDrop: (items: RailLayoutItem[], announcement: string) => void
  /** Segurou e soltou sem arrastar: abre o menu. */
  onHold: (source: RailDragSource) => void
}

/** Quanto o dedo anda antes de virar arrasto (menos que isso é o tremor de quem só segurou). */
export const DRAG_SLOP = 10
/** Longe demais do trilho para o lado: solta sem mudar nada. */
const OUTSIDE = 150

/** Segurar e arrastar no trilho: `start` ao segurar, `move` com o dedo, `end` ao soltar (`cancel` se o gesto morrer). */
export function createRailDragSession(deps: RailDragDeps) {
  let drag: RailDrag | null = null
  let startY = 0
  let moved = false

  function finish(): void {
    drag = null
    deps.onChange(null)
  }

  return {
    /** Devolve se havia um item embaixo do dedo. */
    start(y: number): boolean {
      const source = railItemAt(y, deps.rects())
      if (!source) return false
      drag = { source, target: null }
      startY = y
      moved = false
      deps.onChange(drag)
      return true
    },
    move(y: number, x: number): void {
      if (!drag) return
      moved ||= Math.abs(y - startY) > DRAG_SLOP
      if (!moved) return
      const hover = Math.abs(x) > OUTSIDE ? null : computeRailHover(drag.source, y, deps.rects())
      const target = resolveRailDrop(deps.items(), drag.source, hover)
      if (sameRailTarget(drag.target, target)) return
      drag = { ...drag, target }
      deps.onChange(drag)
    },
    end(): void {
      if (!drag) return
      const { source, target } = drag
      finish()
      if (!moved) return deps.onHold(source)
      if (target) deps.onDrop(applyRailDrop(deps.items(), source, target).items, railAnnouncement(deps.items(), source, target))
    },
    cancel(): void {
      if (drag) finish()
    }
  }
}

export type RailDragSession = ReturnType<typeof createRailDragSession>

/** Como um item do trilho aparece durante o arrasto: é ele que está saindo, ou onde vai cair em relação a ele. */
export type RailDropLook = 'source' | 'before' | 'after' | 'inside' | null

export function railDropLook(drag: RailDrag | null, id: string): RailDropLook {
  if (!drag) return null
  const { source, target } = drag
  if ((source.kind === 'server' ? source.serverId : source.folderId) === id) return 'source'
  return target?.targetId === id ? target.zone : null
}
