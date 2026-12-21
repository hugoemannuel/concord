import { useCallback, useState } from 'react'
import { useCallStore } from '../store/callStore'
import { useNoiseSuppressionStore } from '../store/noiseSuppressionStore'
import { HangUpIcon, LockIcon, LockOpenIcon, NoiseSuppressionIcon } from '../../../shared/ui/icons'
import NoiseSuppressionPopover from './NoiseSuppressionPopover'

// À direita do nome, no painel "Voz conectada": trancar a sala, supressão de
// ruído e desconectar.

// @max-[239px]: sidebar no mínimo (o @container é o SidebarFooter).
const ICON_BUTTON =
  'flex h-8 w-8 @max-[239px]:w-7 shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors'

/** Trancar a sala: só em canal de voz, já conectado. */
function LockButton(): React.JSX.Element | null {
  const available = useCallStore((s) => s.type === 'channel' && s.status === 'active')
  const locked = useCallStore((s) => s.locked)
  const toggleLock = useCallStore((s) => s.toggleLock)
  if (!available) return null
  return (
    <button
      type="button"
      onClick={toggleLock}
      aria-label={locked ? 'Destrancar sala' : 'Trancar sala'}
      title={locked ? 'Destrancar sala' : 'Trancar sala (pedir permissão para entrar)'}
      className={`${ICON_BUTTON} ${
        locked
          ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
          : 'text-gray-300 hover:bg-fg/10 hover:text-strong'
      }`}
    >
      {locked ? (
        <LockIcon className="h-5 w-5 text-amber-400" />
      ) : (
        <LockOpenIcon className="h-5 w-5" />
      )}
    </button>
  )
}

function NoiseButton(): React.JSX.Element {
  const noiseSuppression = useNoiseSuppressionStore((s) => s.enabled)
  /** Botão do popover de supressão de ruído (null = fechado). */
  const [noiseAnchor, setNoiseAnchor] = useState<HTMLElement | null>(null)
  const closeNoise = useCallback(() => setNoiseAnchor(null), [])
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          const button = e.currentTarget
          setNoiseAnchor((open) => (open ? null : button))
        }}
        aria-label="Supressão de ruído"
        aria-expanded={noiseAnchor !== null}
        title={
          noiseSuppression
            ? 'Supressão de ruído fornecida por RNNoise'
            : 'Supressão de ruído desativada'
        }
        className={`${ICON_BUTTON} ${
          noiseAnchor ? 'bg-fg/15 text-strong' : 'hover:bg-fg/10 hover:text-strong'
        } ${noiseSuppression ? 'text-gray-300' : 'text-gray-500'}`}
      >
        <NoiseSuppressionIcon className="h-5 w-5" off={!noiseSuppression} />
      </button>
      {noiseAnchor && <NoiseSuppressionPopover anchor={noiseAnchor} onClose={closeNoise} />}
    </>
  )
}

export default function VoicePanelTools(): React.JSX.Element {
  const endCall = useCallStore((s) => s.endCall)
  return (
    <>
      <LockButton />
      <NoiseButton />
      <button
        type="button"
        onClick={endCall}
        aria-label="Desconectar da voz"
        title="Desconectar"
        className={`${ICON_BUTTON} text-gray-300 hover:bg-danger/15 hover:text-danger`}
      >
        <HangUpIcon className="h-5 w-5" />
      </button>
    </>
  )
}
