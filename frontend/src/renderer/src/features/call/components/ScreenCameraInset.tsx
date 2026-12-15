import { useState } from 'react'
import IconButton from '../../../shared/ui/IconButton'
import { CameraIcon, CameraOffIcon } from '../../../shared/ui/icons'
import type { CallUserInfo } from '../store/callStore'
import { useMeId, usePersonCamera } from '../hooks/usePersonCamera'
import VideoFill from './VideoFill'

// Cliques e arrastes na miniatura não chegam ao tile (foco, tela cheia, zoom da live).
const stop = (e: React.SyntheticEvent): void => e.stopPropagation()
const STOP = { onClick: stop, onDoubleClick: stop, onPointerDown: stop }

/**
 * A câmera de quem transmite, em miniatura no canto da live em tela cheia
 * (issue #796): fora da tela cheia ela já tem o próprio quadro no palco.
 */
export default function ScreenCameraInset({
  user,
  isScreen,
  inFullscreen
}: {
  user: CallUserInfo
  isScreen: boolean
  inFullscreen: boolean
}): React.JSX.Element | null {
  const meId = useMeId()
  const stream = usePersonCamera(isScreen && inFullscreen ? user.id : null)
  const [hidden, setHidden] = useState(false)
  if (!stream) return null
  return (
    <CameraInsetView
      name={user.display_name}
      stream={stream}
      mirror={user.id === meId}
      hidden={hidden}
      onToggle={() => setHidden((h) => !h)}
    />
  )
}

/** A miniatura (ou, oculta, só o botão de mostrar de volta). */
export function CameraInsetView({
  name,
  stream,
  mirror,
  hidden,
  onToggle
}: {
  name: string
  stream: MediaStream
  mirror: boolean
  hidden: boolean
  onToggle: () => void
}): React.JSX.Element {
  if (hidden) {
    return (
      <div className="absolute right-4 top-4 z-40" {...STOP}>
        <IconButton icon={CameraIcon} label="Mostrar câmera" variant="media" size="sm" onClick={onToggle} />
      </div>
    )
  }
  return (
    <div
      role="group"
      aria-label={`Câmera de ${name}`}
      className="absolute right-4 top-4 z-40 aspect-video w-1/4 min-w-28 max-w-80 overflow-hidden rounded-lg border border-subtle bg-black shadow-lg"
      {...STOP}
    >
      <VideoFill stream={stream} fit="cover" mirror={mirror} />
      <IconButton
        icon={CameraOffIcon}
        label="Ocultar câmera"
        variant="media"
        size="sm"
        onClick={onToggle}
        className="absolute right-1.5 top-1.5"
      />
    </div>
  )
}
