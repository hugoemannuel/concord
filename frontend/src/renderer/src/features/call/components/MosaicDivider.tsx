import { useRef } from 'react'
import { GUTTER } from '../lib/streamLayout'

/** Divisória entre dois blocos do mosaico: arrastar reparte o espaço entre eles. */
function MosaicDivider({
  direction,
  onDrag,
  onReset
}: {
  direction: 'row' | 'column'
  /** Deslocamento em px desde o último movimento. */
  onDrag: (deltaPx: number) => void
  onReset: () => void
}): React.JSX.Element {
  const last = useRef<number | null>(null)
  const horizontal = direction === 'row'

  return (
    <div
      role="separator"
      aria-orientation={horizontal ? 'vertical' : 'horizontal'}
      title="Arraste para redimensionar · duplo clique para igualar"
      onPointerDown={(e) => {
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        last.current = horizontal ? e.clientX : e.clientY
      }}
      onPointerMove={(e) => {
        if (last.current === null) return
        const pos = horizontal ? e.clientX : e.clientY
        const delta = pos - last.current
        if (delta !== 0) {
          last.current = pos
          onDrag(delta)
        }
      }}
      onPointerUp={(e) => {
        last.current = null
        e.currentTarget.releasePointerCapture(e.pointerId)
      }}
      onDoubleClick={onReset}
      style={horizontal ? { width: GUTTER } : { height: GUTTER }}
      className={`group/divider relative flex shrink-0 touch-none items-center justify-center ${
        horizontal ? 'cursor-col-resize' : 'cursor-row-resize'
      }`}
    >
      <span
        className={`rounded-full bg-fg/10 transition-colors group-hover/divider:bg-brand group-active/divider:bg-brand ${
          horizontal ? 'h-10 w-1' : 'h-1 w-10'
        }`}
      />
    </div>
  )
}

export default MosaicDivider
