import { useEffect, useId, useState, type CSSProperties } from 'react'
import ServerIcon from '../../../shared/ui/ServerIcon'
import type { VoiceMember } from '../../call/lib/voiceServer'
import type { RailDropZone } from '../lib/serverRailDrop'
import type { ServerRailView } from '../lib/serverRailView'
import type { MenuPoint } from '../lib/menuPoint'
import { useRailMenuTrigger } from '../hooks/useRailMenuTrigger'
import ServerHoverCard from './ServerHoverCard'
import ServerRailBadges from './ServerRailBadges'

const NO_PEOPLE: VoiceMember[] = []

/** Transform vertical aplicado durante o arrasto (evita reflow e usa GPU). */
export function railShiftStyle(shiftPx?: number): CSSProperties | undefined {
  return shiftPx ? { transform: `translateY(${shiftPx}px)` } : undefined
}

/** Linha indicadora de soltar antes ou depois de um item da barra lateral. */
export function RailDropIndicator({ zone }: { zone?: RailDropZone | null }): React.JSX.Element | null {
  if (zone !== 'before' && zone !== 'after') return null
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-1 z-20 h-1 rounded-full bg-brand shadow-md shadow-brand/50 ${
        zone === 'before' ? '-top-1.5' : '-bottom-1.5'
      }`}
    />
  )
}

function itemButtonLook(isActive: boolean, dimmed: boolean, dropZone?: RailDropZone | null): string {
  const dim = dimmed ? 'opacity-50' : ''
  const inside = dropZone === 'inside' ? 'ring-2 ring-brand bg-brand/20 rounded-xl' : ''
  const shape = isActive
    ? 'rounded-xl bg-brand text-white shadow-md shadow-brand/30'
    : 'rounded-[50%] bg-surface border border-subtle text-strong hover:text-white hover:rounded-xl hover:bg-brand hover:shadow-md hover:shadow-brand/30'
  return `${dim} ${shape} ${inside}`
}

interface ServerRailItemProps {
  name: string
  iconUrl?: string | null
  isActive: boolean
  suspended?: boolean
  view: ServerRailView
  /** Quem está em call no servidor (cartão do hover); sem call, vazio. */
  people?: VoiceMember[]
  dragging?: boolean
  isAnyDragging?: boolean
  dropZone?: RailDropZone | null
  shiftPx?: number
  dragProps?: React.HTMLAttributes<HTMLDivElement>
  onOpen: () => void
  /** Botão direito, segurar o dedo ou tecla de menu: onde abrir o menu do servidor. */
  onContextMenu: (point: MenuPoint) => void
}

/** Ícone de um servidor na barra lateral, com selos e o cartão de hover/foco. */
function ServerRailItem({
  name,
  iconUrl,
  isActive,
  suspended = false,
  view,
  people = NO_PEOPLE,
  dragging = false,
  isAnyDragging = false,
  dropZone = null,
  shiftPx = 0,
  dragProps,
  onOpen,
  onContextMenu
}: ServerRailItemProps): React.JSX.Element {
  // Botão sob o mouse/foco: some o cartão ao sair, desfocar, rolar ou iniciar arrasto.
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const cardId = useId()
  const handlesTouchDrag = Boolean(dragProps?.onPointerDown)
  const menu = useRailMenuTrigger(onContextMenu, { touchLongPress: !handlesTouchDrag })
  const hideCard = isAnyDragging || dragging

  useEffect(() => {
    if (hideCard) setAnchor(null)
  }, [hideCard])

  const shownAnchor = hideCard ? null : anchor
  const touchLock = handlesTouchDrag ? 'select-none [-webkit-touch-callout:none]' : ''
  const label = suspended ? `${name} (suspenso)` : name

  return (
    <div
      {...dragProps}
      style={railShiftStyle(shiftPx)}
      className={`relative flex items-center justify-center group/srv transition-transform duration-150 ease-out motion-reduce:transition-none ${touchLock} ${dragging ? 'opacity-30' : ''}`}
    >
      <RailDropIndicator zone={dropZone} />
      <span
        className={`absolute -left-3.5 w-2 rounded-r-full bg-[var(--text-strong)] transition-all duration-200 ${
          isActive ? 'h-10' : 'h-0 group-hover/srv:h-5'
        }`}
      />
      <button
        onClick={onOpen}
        onContextMenu={menu.onContextMenu}
        onPointerDown={menu.onPointerDown}
        onPointerMove={menu.onPointerMove}
        onPointerUp={menu.onPointerUp}
        onPointerCancel={menu.onPointerCancel}
        // Só mouse/caneta: no toque o cartão não abre e não atrapalha o toque no ícone.
        onPointerEnter={(e) => e.pointerType !== 'touch' && !hideCard && setAnchor(e.currentTarget)}
        onPointerLeave={() => {
          menu.cancel()
          setAnchor(null)
        }}
        // Teclado: aparece no foco; clique com mouse também foca, mas aí não é focus-visible.
        onFocus={(e) => e.currentTarget.matches(':focus-visible') && !hideCard && setAnchor(e.currentTarget)}
        onBlur={() => setAnchor(null)}
        aria-label={label}
        aria-describedby={shownAnchor ? cardId : undefined}
        className={`group/btn relative flex h-12 w-12 items-center justify-center font-bold text-ds-md transition-[border-radius,background-color,color,box-shadow,opacity] duration-200 cursor-pointer overflow-hidden ${itemButtonLook(isActive, view.dimmed, dropZone)}`}
      >
        <ServerIcon name={name} iconUrl={iconUrl} size="fill" fallbackClassName="" pinned />
      </button>
      <ServerRailBadges view={view} suspended={suspended} />
      {shownAnchor && (
        <ServerHoverCard
          id={cardId}
          anchor={shownAnchor}
          name={label}
          people={people}
          onClose={() => setAnchor(null)}
        />
      )}
    </div>
  )
}

export default ServerRailItem
