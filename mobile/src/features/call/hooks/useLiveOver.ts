import { useCameraStore } from '../store/cameraStore'
import { useScreenShareStore } from '../store/screenShareStore'

/** A câmera desligou, ou parei de assistir (a transmissão acabou, a chamada acabou): a tela cheia não tem o que mostrar. */
export function useLiveOver(camera: boolean, userId: string): boolean {
  const cameraOn = useCameraStore((s) => s.cameras.includes(userId))
  const watching = useScreenShareStore((s) => s.watching.includes(userId))
  return camera ? !cameraOn : !watching
}
