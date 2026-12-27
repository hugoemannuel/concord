import { useCallback, useState } from 'react'
import { useCallStore } from '../store/callStore'
import { useCanLockCall } from '../hooks/useCanLockCall'
import { useActivityStore } from '../../activity/store/activityStore'
import { useVoiceModStore } from '../store/voiceModStore'
import { isVoiceModActive } from '../lib/voiceModPresets'
import {
  ActivityIcon,
  CameraIcon,
  CameraOffIcon,
  ChevronUpIcon,
  HeadsetIcon,
  HeadsetOffIcon,
  LockIcon,
  LockOpenIcon,
  MicIcon,
  MicOffIcon,
  MonitorIcon,
  PhoneOffIcon,
  SoundboardIcon
} from '../../../shared/ui/icons'
import SoundboardPopover from './SoundboardPopover'
import ActivityPickerPopover from './ActivityPickerPopover'
import ScreenQualityPopover from './ScreenQualityPopover'
import AudioDeviceMenu, { type AudioDeviceKind } from './AudioDeviceMenu'
import { openOnContextMenu } from '../lib/anchorMenu'

/** Setinha no canto do botão (como no Discord): abre o menu de dispositivos dele. */
function DeviceChevron({
  label,
  open,
  onOpen
}: {
  label: string
  open: boolean
  onOpen: (anchor: HTMLElement) => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={(e) => onOpen(e.currentTarget)}
      aria-label={label}
      aria-haspopup="menu"
      aria-expanded={open}
      title={label}
      className={`absolute -right-0.5 -top-0.5 z-10 flex h-4 w-4 cursor-pointer items-center justify-center rounded-full border border-subtle shadow transition-colors hover:bg-brand hover:text-white ${
        open ? 'bg-brand text-white' : 'bg-floating text-gray-300'
      }`}
    >
      <ChevronUpIcon className="h-2.5 w-2.5" />
    </button>
  )
}

function mediaBtnClass(disabled: boolean, active: boolean): string {
  if (disabled) return 'cursor-not-allowed bg-fg/5 text-gray-500 opacity-50'
  if (active) return 'cursor-pointer bg-success-strong text-white hover:bg-success-strong-hover'
  return 'cursor-pointer bg-fg/5 text-gray-200 hover:bg-fg/10'
}

function MicButton({
  open,
  onOpenMenu
}: {
  open: boolean
  onOpenMenu: (anchor: HTMLElement) => void
}): React.JSX.Element {
  const muted = useCallStore((s) => s.muted)
  const canSpeak = useCallStore((s) => s.canSpeak)
  const toggleMute = useCallStore((s) => s.toggleMute)
  const label = muted ? 'Ativar Microfone' : 'Silenciar Microfone'
  return (
    <div className="relative">
      <button
        onClick={toggleMute}
        onContextMenu={openOnContextMenu(onOpenMenu)}
        aria-label={label}
        title={canSpeak ? label : 'Você não pode falar neste canal'}
        className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-colors ${
          muted
            ? 'bg-[var(--text-strong)] text-[var(--bg-primary)]'
            : 'bg-fg/5 text-gray-200 hover:bg-fg/10'
        } ${canSpeak ? '' : 'opacity-50'}`}
      >
        {muted ? <MicOffIcon className="h-5 w-5" /> : <MicIcon className="h-5 w-5" />}
      </button>
      <DeviceChevron label="Opções de entrada" open={open} onOpen={onOpenMenu} />
    </div>
  )
}

function AudioButton({
  open,
  onOpenMenu
}: {
  open: boolean
  onOpenMenu: (anchor: HTMLElement) => void
}): React.JSX.Element {
  const deafened = useCallStore((s) => s.deafened)
  const toggleDeafen = useCallStore((s) => s.toggleDeafen)
  const label = deafened ? 'Ativar Audio' : 'Silenciar Audio'
  return (
    <div className="relative">
      <button
        onClick={toggleDeafen}
        onContextMenu={openOnContextMenu(onOpenMenu)}
        aria-label={label}
        title={label}
        className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-colors ${
          deafened
            ? 'bg-[var(--text-strong)] text-[var(--bg-primary)]'
            : 'bg-fg/5 text-gray-200 hover:bg-fg/10'
        }`}
      >
        {deafened ? <HeadsetOffIcon className="h-5 w-5" /> : <HeadsetIcon className="h-5 w-5" />}
      </button>
      <DeviceChevron label="Opções de saída" open={open} onOpen={onOpenMenu} />
    </div>
  )
}

function CameraButton({
  connected,
  open,
  onOpenMenu
}: {
  connected: boolean
  open: boolean
  onOpenMenu: (anchor: HTMLElement) => void
}): React.JSX.Element {
  const canStream = useCallStore((s) => s.canStream)
  const cameraOn = useCallStore((s) => s.localCameraStream !== null)
  const toggleCamera = useCallStore((s) => s.toggleCamera)
  const blocked = !canStream && !cameraOn
  const label = cameraOn ? 'Desligar câmera' : 'Ligar câmera'
  return (
    <div className="relative">
      <button
        onClick={() => void toggleCamera()}
        disabled={!connected || blocked}
        aria-label={label}
        title={blocked ? 'Você não pode transmitir neste canal' : label}
        className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${mediaBtnClass(!connected || blocked, cameraOn)}`}
      >
        {cameraOn ? <CameraIcon className="h-5 w-5" /> : <CameraOffIcon className="h-5 w-5" />}
      </button>
      <DeviceChevron label="Opções de câmera" open={open} onOpen={onOpenMenu} />
    </div>
  )
}

function ScreenButton({ connected }: { connected: boolean }): React.JSX.Element {
  const sharing = useCallStore((s) => s.isScreenSharing)
  const canStream = useCallStore((s) => s.canStream)
  const startScreenShare = useCallStore((s) => s.startScreenShare)
  const stopScreenShare = useCallStore((s) => s.stopScreenShare)
  const blocked = !canStream && !sharing
  const title = blocked
    ? 'Você não pode transmitir neste canal'
    : sharing
      ? undefined
      : 'Compartilhar tela'
  return (
    <ScreenQualityPopover disabled={!connected}>
      <button
        onClick={() => (sharing ? stopScreenShare() : void startScreenShare())}
        disabled={!connected || blocked}
        aria-label={sharing ? 'Parar de compartilhar tela' : 'Compartilhar tela'}
        title={title}
        className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${mediaBtnClass(!connected || blocked, sharing)}`}
      >
        <MonitorIcon className="h-5 w-5" />
      </button>
    </ScreenQualityPopover>
  )
}

const LOCK_DENIED_TITLE = 'Você não tem permissão para trancar ou destrancar esta sala'

function lockTitle(canLock: boolean, locked: boolean): string {
  if (!canLock) return LOCK_DENIED_TITLE
  return locked ? 'Destrancar sala' : 'Trancar sala (pedir permissão para entrar)'
}

function lockDockClass(disabled: boolean, locked: boolean): string {
  if (disabled) return 'cursor-not-allowed bg-fg/5 text-gray-500 opacity-50'
  if (locked) return 'cursor-pointer bg-amber-500 text-black shadow-sm hover:bg-amber-400'
  return 'cursor-pointer bg-fg/5 text-gray-200 hover:bg-fg/10'
}

function VoiceLockButton({ connected }: { connected: boolean }): React.JSX.Element | null {
  const callType = useCallStore((s) => s.type)
  const canLock = useCanLockCall()
  const locked = useCallStore((s) => s.locked)
  const toggleLock = useCallStore((s) => s.toggleLock)
  if (callType !== 'channel') return null
  const disabled = !connected || !canLock
  return (
    <button
      onClick={toggleLock}
      disabled={disabled}
      aria-label={locked ? 'Destrancar sala' : 'Trancar sala'}
      title={lockTitle(canLock, locked)}
      className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${lockDockClass(disabled, locked)}`}
    >
      {locked ? <LockIcon className="h-5 w-5" /> : <LockOpenIcon className="h-5 w-5" />}
    </button>
  )
}

function SoundboardButton({
  connected,
  open,
  onToggle
}: {
  connected: boolean
  open: boolean
  onToggle: (button: HTMLElement) => void
}): React.JSX.Element | null {
  const callType = useCallStore((s) => s.type)
  const voiceModActive = useVoiceModStore(isVoiceModActive)
  if (callType !== 'channel') return null
  return (
    <button
      onClick={(e) => onToggle(e.currentTarget)}
      disabled={!connected}
      aria-label="Mesa de Áudio"
      aria-expanded={open}
      title="Mesa de Áudio"
      className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
        !connected
          ? 'cursor-not-allowed bg-fg/5 text-gray-500 opacity-50'
          : open
            ? 'cursor-pointer bg-brand text-white'
            : 'cursor-pointer bg-fg/5 text-gray-200 hover:bg-fg/10'
      }`}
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
    </button>
  )
}

function ActivityButton({
  connected,
  open,
  onToggle
}: {
  connected: boolean
  open: boolean
  onToggle: (button: HTMLElement) => void
}): React.JSX.Element {
  const activityRunning = useActivityStore((s) => s.shared !== null || s.local !== null)
  const tone = !connected
    ? 'cursor-not-allowed bg-fg/5 text-gray-500 opacity-50'
    : open
      ? 'cursor-pointer bg-brand text-white'
      : activityRunning
        ? 'cursor-pointer bg-brand/25 text-strong hover:bg-brand/40'
        : 'cursor-pointer bg-fg/5 text-gray-200 hover:bg-fg/10'
  return (
    <button
      onClick={(e) => onToggle(e.currentTarget)}
      disabled={!connected}
      aria-label="Atividades"
      aria-expanded={open}
      title="Atividades"
      className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${tone}`}
    >
      <ActivityIcon className="h-5 w-5" />
    </button>
  )
}

function VoiceControls(): React.JSX.Element {
  const connected = useCallStore((s) => s.status === 'active')
  const endCall = useCallStore((s) => s.endCall)

  const [deviceMenu, setDeviceMenu] = useState<{
    kind: AudioDeviceKind
    anchor: HTMLElement
  } | null>(null)
  const closeDeviceMenu = useCallback(() => setDeviceMenu(null), [])
  const openDeviceMenu =
    (kind: AudioDeviceKind) =>
    (anchor: HTMLElement): void =>
      setDeviceMenu((current) => (current?.kind === kind ? null : { kind, anchor }))

  const [soundboardAnchor, setSoundboardAnchor] = useState<HTMLElement | null>(null)
  const closeSoundboard = useCallback(() => setSoundboardAnchor(null), [])
  const toggleSoundboard = (button: HTMLElement): void =>
    setSoundboardAnchor((open) => (open ? null : button))

  const [activityAnchor, setActivityAnchor] = useState<HTMLElement | null>(null)
  const closeActivities = useCallback(() => setActivityAnchor(null), [])
  const toggleActivity = (button: HTMLElement): void =>
    setActivityAnchor((open) => (open ? null : button))

  return (
    <div className="flex items-center gap-1.5 rounded-full border border-subtle bg-secondary p-1.5 shadow-2xl backdrop-blur-xl">
      <MicButton open={deviceMenu?.kind === 'input'} onOpenMenu={openDeviceMenu('input')} />
      <AudioButton open={deviceMenu?.kind === 'output'} onOpenMenu={openDeviceMenu('output')} />
      <CameraButton
        connected={connected}
        open={deviceMenu?.kind === 'camera'}
        onOpenMenu={openDeviceMenu('camera')}
      />
      <ScreenButton connected={connected} />
      <VoiceLockButton connected={connected} />
      <SoundboardButton
        connected={connected}
        open={soundboardAnchor !== null}
        onToggle={toggleSoundboard}
      />
      <ActivityButton
        connected={connected}
        open={activityAnchor !== null}
        onToggle={toggleActivity}
      />
      <button
        onClick={endCall}
        aria-label="Desconectar"
        title="Desconectar"
        className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-danger-strong text-white transition-colors hover:bg-danger-strong-hover"
      >
        <PhoneOffIcon className="h-5 w-5" />
      </button>
      {deviceMenu && (
        <AudioDeviceMenu
          kind={deviceMenu.kind}
          anchor={deviceMenu.anchor}
          onClose={closeDeviceMenu}
        />
      )}
      {soundboardAnchor && (
        <SoundboardPopover anchor={soundboardAnchor} onClose={closeSoundboard} />
      )}
      {activityAnchor && (
        <ActivityPickerPopover anchor={activityAnchor} onClose={closeActivities} />
      )}
    </div>
  )
}

export default VoiceControls
