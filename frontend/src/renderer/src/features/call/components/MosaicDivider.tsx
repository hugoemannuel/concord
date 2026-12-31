import { useRef } from 'react'
import { dividerKeyDelta } from '../lib/dividerKeys'
import { GUTTER } from '../lib/streamLayout'

/** Divisória entre dois blocos do mosaico: arrastar (ou as setas) reparte o espaço entre eles. */
function MosaicDivider({
  direction,
  percent,
  onDrag,
  onReset
}: {
  direction: 'row' | 'column'
  /** Quanto do espaço dos dois é do primeiro bloco, em %. */
  percent: number
  /** Deslocamento em px desde o último movimento. */
  onDrag: (deltaPx: number) => void
  onReset: () => void
}): React.JSX.Element {
  const last = useRef<number | null>(null)
  const horizontal = direction === 'row'

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label="Divisória entre as transmissões"
      aria-orientation={horizontal ? 'vertical' : 'horizontal'}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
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
      onKeyDown={(e) => {
        const delta = dividerKeyDelta(e.key, direction)
        if (delta === null && e.key !== 'Enter') return
        e.preventDefault()
        e.stopPropagation()
        if (delta === null) onReset()
        else onDrag(delta)
      }}
      style={horizontal ? { width: GUTTER } : { height: GUTTER }}
      className={`group/divider relative z-30 flex shrink-0 touch-none items-center justify-center ${
        horizontal
          ? 'cursor-col-resize pointer-coarse:before:absolute pointer-coarse:before:inset-y-0 pointer-coarse:before:-inset-x-4'
          : 'cursor-row-resize pointer-coarse:before:absolute pointer-coarse:before:inset-x-0 pointer-coarse:before:-inset-y-4'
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
