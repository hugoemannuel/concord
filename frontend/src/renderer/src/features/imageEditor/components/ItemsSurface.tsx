import { useId, useRef } from 'react'
import CloseButton from '../../../shared/ui/CloseButton'
import type { EditHistory } from '../hooks/useEditHistory'
import { useItemGesture, type Grabbed } from '../hooks/useItemGesture'
import type { Items } from '../hooks/useItems'
import { itemKey } from '../lib/editorKeys'
import { itemSize } from '../lib/itemCanvas'
import { findLayer, isPlaced, type PlacedLayer } from '../lib/layers'
import { itemOnStage } from '../lib/placing'
import type { Viewport } from '../lib/viewport'

const nameOf = (item: PlacedLayer): string => `Texto: ${item.text}`

interface ItemBoxProps {
  item: PlacedLayer
  viewport: Viewport
  selected: boolean
  hintId: string
  onKeyDown: (e: React.KeyboardEvent) => void
  onFocus: () => void
  onRemove: () => void
}

/** A área de uma peça: transparente (quem desenha é o canvas), com a moldura e as alças quando escolhida. */
function ItemBox({ item, viewport, selected, hintId, onKeyDown, onFocus, onRemove }: ItemBoxProps): React.JSX.Element {
  const { x, y, width, height } = itemOnStage(item, itemSize(item, viewport.image), viewport)
  return (
    <div
      data-item={item.id}
      role="button"
      tabIndex={0}
      aria-label={nameOf(item)}
      aria-describedby={hintId}
      onKeyDown={onKeyDown}
      onFocus={onFocus}
      className={`focus-ring absolute min-h-11 min-w-11 cursor-move touch-none rounded ${selected ? 'border border-dashed border-white' : ''}`}
      style={{ left: x, top: y, width, height, transform: `translate(-50%, -50%) rotate(${item.angle}rad)` }}
    >
      {selected && (
        <>
          <CloseButton
            label="Apagar"
            size="xs"
            variant="media"
            className="absolute -left-4 -top-4 size-8!"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onRemove}
          />
          <span
            data-grip
            data-testid="alca"
            className="absolute -bottom-5 -right-5 flex size-10 cursor-nwse-resize items-center justify-center"
          >
            <span className="size-4 rounded-full bg-white shadow-md ring-1 ring-black/40" />
          </span>
        </>
      )}
    </div>
  )
}

/** Textos e figurinhas por cima da foto: arrastar, aumentar e girar com o mouse, os dedos ou o teclado. */
function ItemsSurface({
  viewport,
  history,
  items,
  onOpen
}: {
  viewport: Viewport
  history: EditHistory
  items: Items
  /** Tocar de novo na peça escolhida (ou Enter nela). */
  onOpen: (item: PlacedLayer) => void
}): React.JSX.Element {
  const hintId = useId()
  const wasSelected = useRef(false)
  const surface = useRef<HTMLDivElement>(null)
  const { now, shown, settle } = history
  const bounds = now.crop

  const grab = (e: React.PointerEvent): Grabbed | null => {
    const target = e.target as Element
    const id = target.closest<HTMLElement>('[data-item]')?.dataset.item ?? null
    const item = findLayer(now.layers, id)
    wasSelected.current = id !== null && items.selected?.id === id
    items.select(id)
    if (!item) return null
    const pivot = target.closest('[data-grip]') ? itemOnStage(item, itemSize(item, viewport.image), viewport) : null
    return { item, pivot }
  }
  const handlers = useItemGesture({
    viewport,
    bounds,
    grab,
    onDrag: items.preview,
    onDrop: settle,
    onTap: (item) => wasSelected.current && onOpen(item)
  })

  const remove = (id: string): void => {
    items.remove(id)
    surface.current?.focus()
  }
  const onItemKey = (e: React.KeyboardEvent, item: PlacedLayer): void => {
    // O X da peça é um botão dentro dela: o teclado dele não é o da peça.
    if (e.target !== e.currentTarget) return
    const next = itemKey(e, item, bounds)
    if (next) items.put(next, `teclado:${item.id}`)
    else if (e.key === 'Enter') onOpen(item)
    else if (e.key === 'Delete' || e.key === 'Backspace') remove(item.id)
    else return
    e.preventDefault()
    e.stopPropagation()
  }

  return (
    <div ref={surface} tabIndex={-1} className="absolute inset-0 touch-none" {...handlers}>
      <p id={hintId} className="sr-only">
        Setas movem, mais e menos mudam o tamanho, R gira, Enter edita e Delete apaga.
      </p>
      {shown.layers.filter(isPlaced).map((item) => (
        <ItemBox
          key={item.id}
          item={item}
          viewport={viewport}
          hintId={hintId}
          selected={items.selected?.id === item.id}
          onKeyDown={(e) => onItemKey(e, item)}
          onFocus={() => items.select(item.id)}
          onRemove={() => remove(item.id)}
        />
      ))}
    </div>
  )
}

export default ItemsSurface
