import { createPortal } from 'react-dom'
import ServerIcon from '../../../shared/ui/ServerIcon'
import type { Server } from '../api/servers'
import type { RailDragSource, RailDropActionKind } from '../lib/serverRailDrop'
import { FolderGlyph, MiniServerGrid } from './ServerFolderItem'

const GHOST_SIZE = 48
const GHOST_HALF = GHOST_SIZE / 2
const VIEWPORT_MARGIN = 8

/** Posiciona o fantasma direto no DOM (60 fps, sem re-renderizar a lista). */
export function placeRailGhost(
  element: HTMLElement | null,
  point: { x: number; y: number },
  viewport: { width: number; height: number } = {
    width: typeof window === 'undefined' ? 1280 : window.innerWidth,
    height: typeof window === 'undefined' ? 720 : window.innerHeight
  }
): void {
  if (!element) return
  const maxX = Math.max(VIEWPORT_MARGIN, viewport.width - GHOST_SIZE - VIEWPORT_MARGIN)
  const maxY = Math.max(VIEWPORT_MARGIN, viewport.height - GHOST_SIZE - VIEWPORT_MARGIN)
  const x = Math.max(VIEWPORT_MARGIN, Math.min(point.x - GHOST_HALF, maxX))
  const y = Math.max(VIEWPORT_MARGIN, Math.min(point.y - GHOST_HALF, maxY))
  element.style.transform = `translate3d(${x}px, ${y}px, 0)`
}

export interface ServerRailDragGhostProps {
  drag: RailDragSource
  actionKind: RailDropActionKind | null
  server?: Server
  folderServers?: Server[]
  attach: (element: HTMLElement | null) => void
}

function showFolderBadge(drag: RailDragSource, actionKind: RailDropActionKind | null): boolean {
  return drag.kind === 'server' && (actionKind === 'create-folder' || actionKind === 'add-to-folder')
}

/** Fantasma do item arrastado no trilho. Fica no body: o aside tem backdrop-filter. */
export function ServerRailDragGhost({
  drag,
  actionKind,
  server,
  folderServers = [],
  attach
}: ServerRailDragGhostProps): React.JSX.Element {
  return createPortal(
    <div
      ref={attach}
      aria-hidden="true"
      data-testid="rail-drag-ghost"
      className="pointer-events-none fixed left-0 top-0 z-50 h-12 w-12"
    >
      {drag.kind === 'server' ? (
        <div className="relative h-12 w-12 overflow-hidden rounded-xl bg-surface ring-2 ring-brand/70 shadow-2xl shadow-black/50">
          <ServerIcon
            name={server?.name ?? ''}
            iconUrl={server?.icon_url}
            size="fill"
            shape="xl"
            fallbackClassName="font-bold text-ds-md text-strong"
            pinned
          />
        </div>
      ) : (
        <div className="relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl border border-brand/60 bg-floating shadow-2xl shadow-black/50">
          <MiniServerGrid servers={folderServers} />
        </div>
      )}
      {showFolderBadge(drag, actionKind) && (
        <span
          data-testid="rail-ghost-folder-badge"
          className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-brand text-white shadow-md"
        >
          <FolderGlyph size={12} />
        </span>
      )}
      {drag.kind === 'folder' && folderServers.length > 0 && (
        <span
          data-testid="rail-ghost-count-badge"
          className="absolute -bottom-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-ds-xxs font-bold tabular-nums text-white shadow-md"
        >
          {folderServers.length}
        </span>
      )}
    </div>,
    document.body
  )
}
