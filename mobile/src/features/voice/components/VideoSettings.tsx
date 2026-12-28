import { useState } from 'react'
import { Button } from '../../../shared/ui/Button'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import { SwitchRow } from '../../../shared/ui/SwitchRow'
import { VideoPreview } from '../../call/components/VideoPreview'
import { useCameraPrefsStore } from '../../call/store/cameraPrefsStore'
import { useCameraStore } from '../../call/store/cameraStore'

const IDLE = 'Toque em “Testar vídeo” para ver como você aparece.'

/** O vídeo nas configurações: prévia da câmera e se ela aparece antes de ligar na chamada. */
export function VideoSettings() {
  const [testing, setTesting] = useState(false)
  const cameraOn = useCameraStore((s) => s.on)
  const alwaysPreview = useCameraPrefsStore((s) => s.alwaysPreview)
  const setAlwaysPreview = useCameraPrefsStore((s) => s.setAlwaysPreview)
  const flip = useCameraPrefsStore((s) => s.flip)
  const open = testing && !cameraOn
  return (
    <SettingsBlock title="Vídeo" hint={cameraOn ? 'Sua câmera já está ligada na chamada.' : open ? undefined : IDLE}>
      {open ? <VideoPreview /> : null}
      {open ? <Button title="Trocar câmera" variant="secondary" onPress={() => void flip()} /> : null}
      <Button title={open ? 'Parar teste' : 'Testar vídeo'} variant="secondary" disabled={cameraOn} onPress={() => setTesting(!open)} />
      <SwitchRow title="Sempre ver prévia do vídeo" description="Mostra a prévia antes de ligar a câmera em uma chamada." value={alwaysPreview} onChange={setAlwaysPreview} />
    </SettingsBlock>
  )
}
