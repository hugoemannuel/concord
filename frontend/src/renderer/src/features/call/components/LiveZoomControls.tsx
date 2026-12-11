import { MinusIcon, PlusIcon, RefreshIcon } from '../../../shared/ui/icons'
import IconButton from '../../../shared/ui/IconButton'
import type { ZoomLimit } from '../../../shared/lib/zoom/zoomInput'
import { HOVER_REVEAL } from '../lib/hoverReveal'

// Clique, arraste e duplo clique aqui não chegam ao tile (que restauraria o zoom ou abriria a tela cheia).
const stop = (e: React.SyntheticEvent): void => e.stopPropagation()

// aria-disabled (não disabled): nas pontas o foco do teclado não se perde.
const EDGE =
  'aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:bg-transparent'

/**
 * Barra de zoom da live, na lateral esquerda do tile: diminuir, aumentar e
 * restaurar. Em 1x aparece com o mouse no tile (no toque, sempre); ampliada fica
 * à vista. z-40: acima da camada da tela cheia.
 */
export default function LiveZoomControls({
  limit,
  onZoomOut,
  onZoomIn,
  onReset
}: {
  limit: ZoomLimit
  onZoomOut: () => void
  onZoomIn: () => void
  onReset: () => void
}): React.JSX.Element {
  const atMin = limit === 'min'
  return (
    <div
      className={`on-media absolute left-2 top-1/2 z-40 flex -translate-y-1/2 flex-col items-center gap-1 rounded-lg bg-black/70 p-1 backdrop-blur-sm ${
        atMin ? HOVER_REVEAL : ''
      }`}
      onClick={stop}
      onDoubleClick={stop}
      onPointerDown={stop}
    >
      <IconButton
        icon={PlusIcon}
        label="Aumentar zoom"
        aria-disabled={limit === 'max'}
        onClick={onZoomIn}
        className={EDGE}
      />
      <IconButton
        icon={MinusIcon}
        label="Diminuir zoom"
        aria-disabled={atMin}
        onClick={onZoomOut}
        className={EDGE}
      />
      <IconButton
        icon={RefreshIcon}
        label="Restaurar zoom"
        aria-disabled={atMin}
        onClick={onReset}
        className={EDGE}
      />
    </div>
  )
}
