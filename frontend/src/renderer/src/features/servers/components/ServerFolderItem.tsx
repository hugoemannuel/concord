import { useEffect, useId, useState } from 'react'
import { Icon, type IconProps } from '../../../shared/ui/icons'
import ServerIcon from '../../../shared/ui/ServerIcon'
import type { Server } from '../api/servers'
import type { RailDragProps, RailEntryProps } from '../hooks/useServerRailDrag'
import type { RailDropZone } from '../lib/serverRailDrop'
import type { ServerRailView } from '../lib/serverRailView'
import type { MenuPoint } from '../lib/menuPoint'
import { useRailMenuTrigger } from '../hooks/useRailMenuTrigger'
import ServerHoverCard from './ServerHoverCard'
import ServerRailBadges from './ServerRailBadges'
import { RailDropIndicator, railShiftStyle } from './ServerRailItem'

export function FolderGlyph(props: IconProps): React.JSX.Element {
  return (
    <Icon {...props}>
      <path d="M10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-2z" />
    </Icon>
  )
}

/** Grade 2×2 com miniaturas dos primeiros quatro servidores da pasta. */
export function MiniServerGrid({ servers }: { servers: Server[] }): React.JSX.Element {
  const preview = servers.slice(0, 4)
  return (
    <span className="pointer-events-none select-none grid h-full w-full grid-cols-2 grid-rows-2 gap-1 p-1.5">
      {preview.map((srv) => (
        <ServerIcon
          key={srv.id}
          name={srv.name}
          iconUrl={srv.icon_url}
          size="fill"
          shape="full"
          text="xxs"
          className="bg-surface font-bold text-strong"
          fallbackClassName=""
          pinned
        />
      ))}
    </span>
  )
}

interface ServerFolderItemProps {
  name: string
  servers: Server[]
  collapsed: boolean
  anyActive: boolean
  view: ServerRailView
  dragging?: boolean
  isAnyDragging?: boolean
  dropZone?: RailDropZone | null
  shiftPx?: number
  entryProps?: RailEntryProps
  headerDragProps?: RailDragProps
  onToggle: () => void
  onContextMenu: (point: MenuPoint) => void
  children: React.ReactNode
}

function leftBarClass(collapsed: boolean, anyActive: boolean): string {
  if (!collapsed) return 'h-0'
  return anyActive ? 'h-10' : 'h-0 group-hover/folder:h-5'
}

function folderRingClass(dropZone?: RailDropZone | null): string {
  return dropZone === 'inside' ? 'ring-2 ring-brand bg-brand/20' : ''
}

function folderWrapperClass(collapsed: boolean, dropZone?: RailDropZone | null): string {
  if (collapsed) return 'relative flex items-center justify-center'
  return `flex flex-col items-center gap-2 rounded-xl border border-subtle bg-fg/10 px-1 py-1.5 transition-colors ${folderRingClass(dropZone)}`
}

function folderButtonClass(collapsed: boolean, dimmed: boolean, dropZone?: RailDropZone | null): string {
  const fade = collapsed && dimmed ? 'opacity-50' : ''
  const surface = collapsed
    ? `bg-fg/10 text-strong hover:bg-brand/20 ${folderRingClass(dropZone)}`
    : 'bg-surface text-brand hover:bg-brand/20'
  return `${fade} ${surface}`
}

/**
 * Pasta de servidores na barra lateral: recolhida mostra grade 2x2 de miniaturas
 * com selos agregados; aberta envolve o botão de pasta e os servidores numa pílula.
 */
function ServerFolderItem({
  name,
  servers,
  collapsed,
  anyActive,
  view,
  dragging = false,
  isAnyDragging = false,
  dropZone = null,
  shiftPx = 0,
  entryProps,
  headerDragProps,
  onToggle,
  onContextMenu,
  children
}: ServerFolderItemProps): React.JSX.Element {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const cardId = useId()
  const handlesTouchDrag = Boolean(headerDragProps?.onPointerDown)
  const menu = useRailMenuTrigger(onContextMenu, { touchLongPress: !handlesTouchDrag })
  const hideCard = isAnyDragging || dragging

  useEffect(() => {
    if (hideCard) setAnchor(null)
  }, [hideCard])

  const shownAnchor = hideCard ? null : anchor
  const touchLock = handlesTouchDrag ? 'select-none [-webkit-touch-callout:none]' : ''

  return (
    <div
      {...entryProps}
      style={railShiftStyle(shiftPx)}
      className={`relative flex flex-col items-center group/folder transition-transform duration-150 ease-out motion-reduce:transition-none ${dragging ? 'opacity-30' : ''}`}
    >
      <RailDropIndicator zone={dropZone} />
      <div className={folderWrapperClass(collapsed, dropZone)}>
        <div {...headerDragProps} className={`relative flex items-center justify-center ${touchLock}`}>
          <span
            className={`absolute -left-3.5 w-2 rounded-r-full bg-[var(--text-strong)] transition-all duration-200 ${leftBarClass(collapsed, anyActive)}`}
          />
          <button
            type="button"
            onClick={onToggle}
            onContextMenu={menu.onContextMenu}
            onPointerDown={menu.onPointerDown}
            onPointerMove={menu.onPointerMove}
            onPointerUp={menu.onPointerUp}
            onPointerCancel={menu.onPointerCancel}
            onPointerEnter={(e) => e.pointerType !== 'touch' && !hideCard && setAnchor(e.currentTarget)}
            onPointerLeave={() => {
              menu.cancel()
              setAnchor(null)
            }}
            onFocus={(e) => e.currentTarget.matches(':focus-visible') && !hideCard && setAnchor(e.currentTarget)}
            onBlur={() => setAnchor(null)}
            aria-label={name}
            aria-expanded={!collapsed}
            aria-describedby={shownAnchor ? cardId : undefined}
            className={`relative flex h-12 w-12 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-subtle transition-[background-color,box-shadow,opacity] duration-200 ${folderButtonClass(collapsed, view.dimmed, dropZone)}`}
          >
            {collapsed ? <MiniServerGrid servers={servers} /> : <FolderGlyph size={24} />}
          </button>
          {collapsed && <ServerRailBadges view={view} />}
        </div>
        {!collapsed && <div className="flex flex-col items-center gap-2">{children}</div>}
      </div>
      {shownAnchor && (
        <ServerHoverCard
          id={cardId}
          anchor={shownAnchor}
          name={name}
          people={[]}
          onClose={() => setAnchor(null)}
        />
      )}
    </div>
  )
}

export default ServerFolderItem
