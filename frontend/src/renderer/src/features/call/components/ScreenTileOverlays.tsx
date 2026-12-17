import type { CallUserInfo } from '../store/callStore'
import { useAnnotationStore } from '../store/annotationStore'
import { STRIP_BUTTONS, topStripLayer } from '../lib/hoverReveal'
import CloseButton from '../../../shared/ui/CloseButton'
import IconButton from '../../../shared/ui/IconButton'
import { LayoutGridIcon, PencilIcon } from '../../../shared/ui/icons'
import ScreenWatchersOverlay from './ScreenWatchersOverlay'
import PalpiteChip from '../../palpites/components/PalpiteChip'
import { SoloAudioChip } from './SoloAudioButton'

/**
 * Faixa superior unificada sobre o vídeo da transmissão (estilo Discord):
 * aparece no hover/foco/toque com Voltar à grade, Ao vivo, espectadores,
 * Desenhar e Parar de assistir — sem botões soltos flutuando o tempo todo.
 */
export default function ScreenTileOverlays({
  user,
  watchers,
  isScreen = true,
  onClose,
  onExitFocus
}: {
  user: CallUserInfo
  watchers?: CallUserInfo[]
  isScreen?: boolean
  onClose?: () => void
  /** Presente no modo foco: botão "Voltar para a grade" integrado à faixa. */
  onExitFocus?: () => void
}): React.JSX.Element {
  const isDrawing = useAnnotationStore((s) => Boolean(s.drawingActive[user.id]))
  const toggleDrawing = useAnnotationStore((s) => s.toggleDrawing)
  const stripLayer = topStripLayer(isDrawing)

  return (
    <>
      {isScreen && (
        <div className="pointer-events-none absolute right-2.5 top-2.5 z-20 flex items-center gap-1.5 group-hover/tile:opacity-0 focus-within:opacity-0">
          <SoloAudioChip userId={user.id} />
          <PalpiteChip sharerId={user.id} />
        </div>
      )}
      <div
        className={`on-media absolute inset-x-0 top-0 flex items-center justify-between gap-2 bg-gradient-to-b from-black/75 via-black/35 to-transparent px-2.5 pb-6 pt-2 ${stripLayer}`}
      >
        <div className={`flex min-w-0 items-center gap-1.5 ${STRIP_BUTTONS}`}>
          {onExitFocus && (
            <IconButton
              icon={LayoutGridIcon}
              label="Voltar para a grade"
              variant="media"
              size="sm"
              onClick={(e) => {
                e.stopPropagation()
                onExitFocus()
              }}
            />
          )}
          {isScreen && (
            <div className="flex shrink-0 items-center gap-1.5 rounded-md bg-danger-strong px-1.5 py-0.5">
              <span className="h-1.5 w-1.5 rounded-full bg-white" />
              <span className="text-ds-xxs font-bold uppercase tracking-wide text-white">
                Ao vivo
              </span>
            </div>
          )}
          {isScreen && watchers && watchers.length > 0 && (
            <ScreenWatchersOverlay watchers={watchers} />
          )}
        </div>

        <div className={`flex shrink-0 items-center gap-1.5 ${STRIP_BUTTONS}`}>
          {isScreen && <SoloAudioChip userId={user.id} />}
          {isScreen && <PalpiteChip sharerId={user.id} />}
          {isScreen && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                toggleDrawing(user.id)
              }}
              aria-label="Anotações na transmissão"
              title={
                isDrawing ? 'Fechar anotações' : 'Anotar / Desenhar na transmissão (Epic Pen)'
              }
              className={`focus-ring flex h-8 cursor-pointer items-center gap-1 rounded-md px-2 text-ds-xs font-semibold transition-colors ${
                isDrawing
                  ? 'bg-success-strong text-white shadow-md ring-1 ring-fg/30'
                  : 'bg-black/70 text-normal hover:bg-black/85 hover:text-white'
              }`}
            >
              <PencilIcon size={16} />
              <span className="hidden sm:inline">Desenhar</span>
            </button>
          )}
          {onClose && (
            <CloseButton
              label="Parar de assistir"
              size="sm"
              variant="media"
              onClick={(e) => {
                e.stopPropagation()
                onClose()
              }}
            />
          )}
        </div>
      </div>
    </>
  )
}
