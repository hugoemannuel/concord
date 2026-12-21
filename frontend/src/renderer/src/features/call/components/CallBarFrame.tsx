import { useCallStore, type CallUserInfo } from '../store/callStore'
import {
  CameraIcon,
  CameraOffIcon,
  ChevronUpIcon,
  HeadsetIcon,
  HeadsetOffIcon,
  MicIcon,
  MicOffIcon,
  PhoneOffIcon
} from '../../../shared/ui/icons'
import { useDirectCallNicknames } from '../../servers/hooks/useServerNames'
import { withServerNames } from '../../servers/lib/serverNames'
// Avatar de quem está na chamada: o GIF segue a regra da call (ver CallAvatar).
import Avatar from './CallAvatar'
import StyledName from '../../profile/components/StyledName'

/** Microfone, câmera, áudio, encerrar e expandir. */
function BarControls(): React.JSX.Element {
  const status = useCallStore((s) => s.status)
  const muted = useCallStore((s) => s.muted)
  const deafened = useCallStore((s) => s.deafened)
  const cameraOn = useCallStore((s) => s.localCameraStream !== null)
  const toggleMute = useCallStore((s) => s.toggleMute)
  const toggleDeafen = useCallStore((s) => s.toggleDeafen)
  const toggleCamera = useCallStore((s) => s.toggleCamera)
  const endCall = useCallStore((s) => s.endCall)
  const setMinimized = useCallStore((s) => s.setDmMinimized)
  return (
    <div className="flex shrink-0 items-center gap-1">
      <button
        onClick={toggleMute}
        aria-label={muted ? 'Ativar Microfone' : 'Silenciar Microfone'}
        title={muted ? 'Ativar Microfone' : 'Silenciar Microfone'}
        className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors ${
          muted
            ? 'bg-[var(--text-strong)] text-[var(--bg-primary)]'
            : 'bg-fg/5 text-gray-300 hover:bg-fg/10 hover:text-strong'
        }`}
      >
        {muted ? <MicOffIcon className="h-4 w-4" /> : <MicIcon className="h-4 w-4" />}
      </button>
      <button
        onClick={() => void toggleCamera()}
        disabled={status !== 'active'}
        aria-label={cameraOn ? 'Desligar câmera' : 'Ligar câmera'}
        title={cameraOn ? 'Desligar câmera' : 'Ligar câmera'}
        className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
          status !== 'active'
            ? 'cursor-not-allowed bg-fg/5 text-gray-500 opacity-50'
            : cameraOn
              ? 'cursor-pointer bg-success-strong text-white hover:bg-success-strong-hover'
              : 'cursor-pointer bg-fg/5 text-gray-300 hover:bg-fg/10 hover:text-strong'
        }`}
      >
        {cameraOn ? (
          <CameraIcon className="h-4 w-4" />
        ) : (
          <CameraOffIcon className="h-4 w-4" />
        )}
      </button>
      <button
        onClick={toggleDeafen}
        aria-label={deafened ? 'Ativar Audio' : 'Silenciar Audio'}
        title={deafened ? 'Ativar Audio' : 'Silenciar Audio'}
        className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors ${
          deafened
            ? 'bg-[var(--text-strong)] text-[var(--bg-primary)]'
            : 'bg-fg/5 text-gray-300 hover:bg-fg/10 hover:text-strong'
        }`}
      >
        {deafened ? (
          <HeadsetOffIcon className="h-4 w-4" />
        ) : (
          <HeadsetIcon className="h-4 w-4" />
        )}
      </button>
      <button
        onClick={endCall}
        aria-label="Encerrar chamada"
        title="Encerrar"
        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-danger-strong text-white transition-colors hover:bg-danger-strong-hover"
      >
        <PhoneOffIcon className="h-4 w-4" />
      </button>
      <button
        onClick={() => setMinimized(false)}
        aria-label="Expandir chamada"
        title="Expandir"
        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-fg/5 text-gray-300 transition-colors hover:bg-fg/10 hover:text-strong"
      >
        <ChevronUpIcon className="h-4 w-4" />
      </button>
    </div>
  )
}

/** Barrinha estilo Discord: chamada direta minimizada, com o chat visível abaixo. */
export default function DmCallBar({
  peer,
  speaking,
  statusLabel
}: {
  peer: CallUserInfo
  speaking: boolean
  /** Duração da chamada ou "Chamando...". */
  statusLabel: string
}): React.JSX.Element {
  const [shown] = withServerNames([peer], useDirectCallNicknames())
  return (
    <div className="flex h-14 shrink-0 items-center justify-between border-b border-subtle bg-primary px-4">
      <div className="flex min-w-0 items-center gap-2.5">
        <Avatar
          userId={peer.id}
          name={shown.display_name}
          avatarUrl={peer.avatar_url}
          decorationUrl={peer.avatar_decoration_url}
          size={32}
          animate="always"
          speaking={speaking}
          className={`rounded-full transition-shadow ${
            speaking ? 'ring-2 ring-success' : ''
          }`}
        />
        <div className="min-w-0 leading-tight">
          <p className="truncate text-sm font-bold text-strong">
            <StyledName name={shown.display_name} userId={peer.id} style={shown.name_style} />
          </p>
          <p className="text-[11px] text-gray-400">{statusLabel}</p>
        </div>
      </div>
      <BarControls />
    </div>
  )
}
