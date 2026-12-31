import type { useResizeGesture } from '../hooks/useResizeGesture'

/**
 * Divisória arrastável entre a chamada e o chat. `row`: os dois lado a lado
 * (a barra é em pé); `column`: um em cima do outro. O traço é fino, mas a área
 * de pegar é maior, e no toque tem 44 px.
 */
export default function SplitHandle({
  direction,
  label,
  value,
  min,
  max,
  className = '',
  handlers
}: {
  direction: 'row' | 'column'
  label: string
  value: number
  min: number
  max: number
  className?: string
  handlers: ReturnType<typeof useResizeGesture>
}): React.JSX.Element {
  const row = direction === 'row'
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation={row ? 'vertical' : 'horizontal'}
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      title="Arraste para redimensionar (duplo clique volta ao padrão)"
      {...handlers}
      className={`group/split focus-ring-inset z-30 pointer-coarse:before:absolute pointer-coarse:before:content-[''] flex shrink-0 touch-none select-none items-center justify-center ${
        row
          ? 'w-2 cursor-col-resize pointer-coarse:before:inset-y-0 pointer-coarse:before:-inset-x-4.5'
          : 'relative h-2 cursor-row-resize pointer-coarse:h-6 pointer-coarse:before:inset-x-0 pointer-coarse:before:-inset-y-2.5'
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className={`rounded-full bg-fg/15 transition-colors group-hover/split:bg-brand group-active/split:bg-brand ${
          row ? 'h-10 w-1' : 'h-1 w-10'
        }`}
      />
    </div>
  )
}
