import { useCallback, useState } from 'react'
import { useCallStore } from '../store/callStore'
import { useCanLockCall } from '../hooks/useCanLockCall'
import { useNoiseSuppressionStore } from '../store/noiseSuppressionStore'
import { HangUpIcon, LockIcon, LockOpenIcon, NoiseSuppressionIcon } from '../../../shared/ui/icons'
import NoiseSuppressionPopover from './NoiseSuppressionPopover'

// À direita do nome, no painel "Voz conectada": trancar a sala, supressão de
// ruído e desconectar.

// @max-[239px]: sidebar no mínimo (o @container é o SidebarFooter).
const ICON_BUTTON_BASE =
  'flex h-8 w-8 @max-[239px]:w-7 shrink-0 items-center justify-center rounded-md transition-colors'
const ICON_BUTTON = `${ICON_BUTTON_BASE} cursor-pointer`
const LOCK_DENIED_TITLE = 'Você não tem permissão para trancar ou destrancar esta sala'

function lockPanelTitle(canLock: boolean, locked: boolean): string {
  if (!canLock) return LOCK_DENIED_TITLE
  return locked ? 'Destrancar sala' : 'Trancar sala (pedir permissão para entrar)'
}

function lockPanelClass(canLock: boolean, locked: boolean): string {
  if (!canLock) return 'cursor-not-allowed text-gray-500 opacity-50'
  if (locked) return 'cursor-pointer bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
  return 'cursor-pointer text-gray-300 hover:bg-fg/10 hover:text-strong'
}

/** Trancar a sala: visível em canal de voz ativo; desabilitado sem LOCK_VOICE_CHANNEL. */
function LockButton(): React.JSX.Element | null {
  const available = useCallStore((s) => s.type === 'channel' && s.status === 'active')
  const canLock = useCanLockCall()
  const locked = useCallStore((s) => s.locked)
  const toggleLock = useCallStore((s) => s.toggleLock)
  if (!available) return null
  return (
    <button
      type="button"
      onClick={toggleLock}
      disabled={!canLock}
      aria-label={locked ? 'Destrancar sala' : 'Trancar sala'}
      title={lockPanelTitle(canLock, locked)}
      className={`${ICON_BUTTON_BASE} ${lockPanelClass(canLock, locked)}`}
    >
      {locked ? (
        <LockIcon className={canLock ? 'h-5 w-5 text-amber-400' : 'h-5 w-5'} />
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
