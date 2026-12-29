import { useCallNoticeStore } from '../store/callNoticeStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useCameraStore } from '../store/cameraStore'
import { usePublishStore } from '../store/publishStore'
import type { ControllerDeps } from './controllerDeps'
import { streamBlockReason } from './publishPermissions'

const notice = (message: string): void => useCallNoticeStore.getState().show(message)

/** A minha câmera na chamada (e quem mais está com a câmera ligada). */
export function createCameraControl({ media, ensureCameraPermission }: Pick<ControllerDeps, 'media' | 'ensureCameraPermission'>) {
  media.onCameras((ids) => {
    // A sala ainda avisa enquanto fecha: nada disso é da chamada que acabou.
    if (useCallSessionStore.getState().phase !== 'idle') useCameraStore.getState().setCameras(ids)
  })

  /** Liga ou desliga a minha câmera; sem permissão ou com a câmera ocupada, avisa e fica desligada. */
  async function toggleCamera(): Promise<void> {
    const store = useCameraStore.getState()
    const next = !store.on
    const blocked = next && streamBlockReason(usePublishStore.getState().canStream)
    if (blocked) return notice(blocked)
    if (next && !(await ensureCameraPermission())) return notice('Sem permissão da câmera. Libere nas configurações do Android.')
    try {
      await media.setCameraEnabled(next)
      store.setOn(next)
    } catch {
      store.setOn(false)
      await media.setCameraEnabled(false).catch(() => {})
      notice('Não foi possível ligar a câmera.')
    }
  }

  async function flipCamera(): Promise<void> {
    await media.flipCamera().catch(() => notice('Não foi possível trocar de câmera.'))
  }

  /** Perdi o direito de transmitir. */
  const stop = async (): Promise<void> => (useCameraStore.getState().on ? toggleCamera() : undefined)

  return { toggleCamera, flipCamera, stop }
}
