import { useCallback, useState } from 'react'
import { useCallStore } from '../store/callStore'
import { useActivityStore } from '../../activity/store/activityStore'
import { useVoiceModStore } from '../store/voiceModStore'
import { isVoiceModActive } from '../lib/voiceModPresets'
import {
  ActivityIcon,
  CameraIcon,
  CameraOffIcon,
  MonitorIcon,
  SoundboardIcon
} from '../../../shared/ui/icons'
import ActivityPickerPopover from './ActivityPickerPopover'
import ScreenQualityPopover from './ScreenQualityPopover'
import SoundboardPopover from './SoundboardPopover'

// A fileira de baixo do painel "Voz conectada": câmera, tela, atividades e
// mesa de áudio, cada botão com o próprio estado.

/**
 * Cor do botão: 'on' = câmera/tela ligada (verde); 'open' = popover aberto e
 * 'running' = atividade rodando (roxo, como no palco).
 */
type RowTone = 'idle' | 'on' | 'open' | 'running'

const ROW_TONE: Record<RowTone, string> = {
  idle: 'bg-fg/6 text-gray-200 hover:bg-fg/12 hover:text-strong',
  on: 'bg-success-strong text-white hover:bg-success-strong-hover',
  open: 'bg-brand text-white',
  running: 'bg-brand/25 text-strong hover:bg-brand/40'
}

/**
 * Botão da fileira de baixo (câmera, tela, atividades, mesa de áudio). O
 * rótulo já diz o estado ("Ligar câmera"/"Desligar câmera"), então sem
 * aria-pressed (o leitor de tela anunciaria o estado duas vezes).
 */
function RowButton({
  label,
  title,
  tone = 'idle',
  disabled = false,
  expanded,
  onClick,
  children
}: {
  label: string
  title?: string
  tone?: RowTone
  disabled?: boolean
  expanded?: boolean
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-expanded={expanded}
      title={title}
      className={`flex h-8 min-w-0 flex-1 items-center justify-center rounded-md transition-colors ${
        disabled ? 'cursor-not-allowed bg-fg/5 text-gray-600' : `cursor-pointer ${ROW_TONE[tone]}`
      }`}
    >
      {children}
    </button>
  )
}

function CameraButton(): React.JSX.Element {
  const connected = useCallStore((s) => s.status === 'active')
  const canStream = useCallStore((s) => s.canStream)
  const cameraOn = useCallStore((s) => s.localCameraStream !== null)
  const toggleCamera = useCallStore((s) => s.toggleCamera)
  const cameraBlocked = !canStream && !cameraOn
  return (
    <RowButton
      label={cameraOn ? 'Desligar câmera' : 'Ligar câmera'}
      title={
        cameraBlocked
          ? 'Você não pode transmitir neste canal'
          : cameraOn
            ? 'Desligar câmera'
            : 'Ligar câmera'
      }
      tone={cameraOn ? 'on' : 'idle'}
      disabled={!connected || cameraBlocked}
      onClick={() => void toggleCamera()}
    >
      {cameraOn ? <CameraIcon className="h-5 w-5" /> : <CameraOffIcon className="h-5 w-5" />}
    </RowButton>
  )
}

function ScreenButton(): React.JSX.Element {
  const connected = useCallStore((s) => s.status === 'active')
  const canStream = useCallStore((s) => s.canStream)
  const sharing = useCallStore((s) => s.isScreenSharing)
  const startScreenShare = useCallStore((s) => s.startScreenShare)
  const stopScreenShare = useCallStore((s) => s.stopScreenShare)
  const screenBlocked = !canStream && !sharing
  return (
    <ScreenQualityPopover className="min-w-0 flex-1" align="start" disabled={!connected}>
      <RowButton
        label={sharing ? 'Parar de compartilhar tela' : 'Compartilhar tela'}
        title={
          screenBlocked
            ? 'Você não pode transmitir neste canal'
            : sharing
              ? undefined
              : 'Compartilhar tela'
        }
        tone={sharing ? 'on' : 'idle'}
        disabled={!connected || screenBlocked}
        onClick={() => (sharing ? stopScreenShare() : void startScreenShare())}
      >
        <MonitorIcon className="h-5 w-5" />
      </RowButton>
    </ScreenQualityPopover>
  )
}

function ActivitiesButton(): React.JSX.Element {
  const connected = useCallStore((s) => s.status === 'active')
  const activityRunning = useActivityStore((s) => s.shared !== null || s.local !== null)
  /** Botão do seletor de atividades (null = fechado). */
  const [activityAnchor, setActivityAnchor] = useState<HTMLElement | null>(null)
  const closeActivities = useCallback(() => setActivityAnchor(null), [])
  return (
    <>
      <RowButton
        label="Atividades"
        title="Atividades"
        tone={activityAnchor ? 'open' : activityRunning ? 'running' : 'idle'}
        expanded={connected ? activityAnchor !== null : undefined}
        disabled={!connected}
        onClick={(e) => {
          const button = e.currentTarget
          setActivityAnchor((open) => (open ? null : button))
        }}
      >
        <ActivityIcon className="h-5 w-5" />
      </RowButton>
      {activityAnchor && connected && (
        <ActivityPickerPopover anchor={activityAnchor} onClose={closeActivities} />
      )}
    </>
  )
}

function SoundboardButton(): React.JSX.Element {
  const type = useCallStore((s) => s.type)
  const connected = useCallStore((s) => s.status === 'active')
  const voiceModActive = useVoiceModStore(isVoiceModActive)
  /** Botão do popover da mesa de áudio (null = fechado). */
  const [soundboardAnchor, setSoundboardAnchor] = useState<HTMLElement | null>(null)
  const closeSoundboard = useCallback(() => setSoundboardAnchor(null), [])
  const soundboardAvailable = type === 'channel' && connected
  return (
    <>
      <RowButton
        label="Mesa de Áudio"
        title={
          type === 'channel' ? 'Mesa de Áudio' : 'A mesa de áudio é só em canais de servidor'
        }
        tone={soundboardAnchor ? 'open' : 'idle'}
        expanded={soundboardAvailable ? soundboardAnchor !== null : undefined}
        disabled={!soundboardAvailable}
        onClick={(e) => {
          const button = e.currentTarget
          setSoundboardAnchor((open) => (open ? null : button))
        }}
      >
        <span className="relative">
          <SoundboardIcon className="h-5 w-5" />
          {voiceModActive && (
            <span
              aria-hidden="true"
              className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-success-strong"
            />
          )}
        </span>
      </RowButton>
      {soundboardAnchor && soundboardAvailable && (
        <SoundboardPopover anchor={soundboardAnchor} onClose={closeSoundboard} />
      )}
    </>
  )
}

export default function VoicePanelActions(): React.JSX.Element {
  // Os sons são de servidor: na chamada em grupo a mesa nem aparece.
  const group = useCallStore((s) => s.type === 'group')
  return (
    <div className="mt-2 flex gap-2">
      <CameraButton />
      <ScreenButton />
      <ActivitiesButton />
      {!group && <SoundboardButton />}
    </div>
  )
}
