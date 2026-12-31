import type { useResizeGesture } from '../hooks/useResizeGesture'

export interface CornerGrip {
  left: boolean
  top: boolean
}

/** Alça no canto de um vídeo: arrastar muda o tamanho sem mudar a proporção. */
export default function CornerHandle({
  label,
  percent,
  min,
  grip,
  className,
  handlers
}: {
  label: string
  /** Tamanho de agora e o menor possível, em % do maior. */
  percent: number
  min: number
  /** Em que canto está (o desenho e o cursor acompanham). */
  grip: CornerGrip
  /** Onde fica, em relação ao pai. */
  className: string
  handlers: ReturnType<typeof useResizeGesture>
}): React.JSX.Element {
  const cursor = grip.left === grip.top ? 'cursor-nwse-resize' : 'cursor-nesw-resize'
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-valuetext={`${percent}%`}
      title="Arraste para mudar o tamanho (duplo clique volta ao padrão)"
      {...handlers}
      className={`group/corner focus-ring absolute flex size-6 touch-none select-none rounded pointer-coarse:size-11 max-md:hidden ${
        grip.top ? 'items-start' : 'items-end'
      } ${grip.left ? 'justify-start' : 'justify-end'} ${cursor} ${className}`}
    >
      <span
        aria-hidden="true"
        className={`size-3.5 border-fg/50 transition-colors group-hover/corner:border-brand group-active/corner:border-brand pointer-coarse:size-5 ${
          grip.top ? 'border-t-3' : 'border-b-3'
        } ${grip.left ? 'border-l-3' : 'border-r-3'}`}
      />
    </div>
  )
}
