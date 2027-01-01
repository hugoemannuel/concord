import { useNavigate } from 'react-router-dom'
import { useCallStore } from '../store/callStore'
import { useCallNicknames } from '../../servers/hooks/useServerNames'
import { serverDisplayName } from '../../servers/lib/serverNames'
import { useMiniPlayerBox } from '../hooks/useMiniPlayerBox'
import { miniPlayerTarget } from '../lib/screenWatch'
import CloseButton from '../../../shared/ui/CloseButton'
import CornerHandle, { type CornerGrip } from './CornerHandle'
import VideoFill from './VideoFill'
import { currentCallRoute } from '../store/currentCallRoute'

/** A alça fica no canto virado para o meio da janela, um pouco para fora. */
const gripPlace = ({ left, top }: CornerGrip): string =>
  `z-10 ${left ? '-left-2' : '-right-2'} ${top ? '-top-2' : '-bottom-2'}`

/**
 * Transmissão assistida fora da tela da call (outro canal, servidor, DM ou
 * DM minimizada): miniatura que continua passando, no canto ou onde o usuário
 * arrastar, do tamanho que escolher (lembrados entre aberturas). O som segue no CallOverlay. Clicar sem
 * arrastar (ou Enter/Espaço) volta à call com a transmissão em destaque.
 */
function ScreenMiniPlayer(): React.JSX.Element | null {
  const navigate = useNavigate()
  const nicknames = useCallNicknames()
  const status = useCallStore((s) => s.status)
  const participants = useCallStore((s) => s.participants)
  const mediaPeers = useCallStore((s) => s.mediaPeers)
  const stageVisible = useCallStore((s) => s.stageVisible)
  const watchedScreenIds = useCallStore((s) => s.watchedScreenIds)
  const focusedScreenUserId = useCallStore((s) => s.focusedScreenUserId)
  const screenStreams = useCallStore((s) => s.screenStreams)
  const focusWatchedScreen = useCallStore((s) => s.focusWatchedScreen)
  const stopWatchingScreen = useCallStore((s) => s.stopWatchingScreen)

  const id = miniPlayerTarget(watchedScreenIds, focusedScreenUserId, screenStreams)
  const visible = status === 'active' && !stageVisible && !!id

  const { drag, width, resize } = useMiniPlayerBox(visible)
  const { ref, shown, dragging, handlers, takeClick } = drag

  if (!visible || !id) return null

  const name = serverDisplayName(
    { nickname: nicknames?.[id] },
    { display_name: participants.find((p) => p.id === id)?.display_name || mediaPeers[id] }
  )

  const handleOpen = (): void => {
    focusWatchedScreen(id)
    const route = currentCallRoute()
    if (route) navigate(route)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    // Enter num botão de dentro (estatísticas, janela flutuante) é dele.
    if (e.target !== e.currentTarget) return
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    handleOpen()
  }

  return (
    <div
      ref={ref}
      style={{ right: shown.right, bottom: shown.bottom, width }}
      className="on-media fixed z-40 aspect-video rounded-lg shadow-xl ring-2 ring-success"
    >
      <div
        onClick={() => {
          if (takeClick()) handleOpen()
        }}
        onKeyDown={handleKeyDown}
        {...handlers}
        role="button"
        tabIndex={0}
        aria-label={`Voltar para a chamada: transmissão de ${name}`}
        title="Voltar para a chamada (arraste para mover)"
        className={`absolute inset-0 touch-none select-none overflow-hidden rounded-lg bg-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
          dragging ? 'cursor-grabbing' : 'cursor-pointer'
        }`}
      >
        <VideoFill stream={screenStreams[id]} fit="contain" />
        <div className="absolute left-2 top-2 flex items-center gap-1.5 rounded-md bg-danger-strong px-1.5 py-0.5">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
          <span className="text-ds-xxs font-bold uppercase tracking-wide text-white">Ao vivo</span>
        </div>
        <div className="absolute bottom-2 left-2 max-w-[calc(100%-1rem)] rounded-md bg-black/60 px-2 py-1 backdrop-blur-sm on-media">
          <span className="block truncate text-ds-xs font-semibold text-strong">{name}</span>
        </div>
      </div>
      <CloseButton
        size="sm"
        variant="media"
        label="Fechar transmissão"
        onClick={() => stopWatchingScreen(id)}
        className="absolute right-2 top-2 z-20"
      />
      <CornerHandle
        label="Tamanho da miniatura"
        percent={resize.percent}
        min={resize.min}
        grip={resize.grip}
        className={gripPlace(resize.grip)}
        handlers={resize.handlers}
      />
    </div>
  )
}

export default ScreenMiniPlayer
