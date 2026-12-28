import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { SwitchRow } from '../../../shared/ui/SwitchRow'
import { useCameraPrefsStore } from '../store/cameraPrefsStore'
import { VideoPreview } from './VideoPreview'

/** "Prévia do vídeo": como eu apareço, antes de ligar a câmera na chamada. */
export function CameraPreviewSheet({ onConfirm, onClose }: { onConfirm: () => void; onClose: () => void }) {
  const alwaysPreview = useCameraPrefsStore((s) => s.alwaysPreview)
  const setAlwaysPreview = useCameraPrefsStore((s) => s.setAlwaysPreview)
  const flip = useCameraPrefsStore((s) => s.flip)
  const confirm = (): void => {
    onClose()
    onConfirm()
  }
  return (
    <ModalSheet title="Prévia do vídeo" onClose={onClose}>
      <VideoPreview />
      <Button title="Trocar câmera" variant="secondary" onPress={() => void flip()} />
      <SwitchRow title="Sempre ver prévia do vídeo" value={alwaysPreview} onChange={setAlwaysPreview} />
      <Button title="Ligar câmera" onPress={confirm} />
    </ModalSheet>
  )
}
