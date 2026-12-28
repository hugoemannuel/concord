import { useAnnouncedLivesStore } from '../store/announcedLivesStore'
import { useAudioOutputStore } from '../store/audioOutputStore'
import { useCallLockAccessStore } from '../store/callLockAccessStore'
import { useCallSessionStore, type CallSession } from '../store/callSessionStore'
import { useCameraStore } from '../store/cameraStore'
import { useConnectionQualityStore } from '../store/connectionQualityStore'
import { useDrawingStore } from '../store/drawingStore'
import { useParticipantsStore } from '../store/participantsStore'
import { usePublishStore } from '../store/publishStore'
import { useScreenShareStore } from '../store/screenShareStore'
import { useSpeakingStore } from '../store/speakingStore'
import type { ControllerDeps } from './controllerDeps'
import { playOwnSound } from './personSounds'

interface TeardownDeps extends Pick<ControllerDeps, 'media' | 'ws'> {
  /** A chamada acabou, antes de desligar a mídia (o controlador esquece o que tinha dela). */
  onIdle: () => void
}

function resetStores(): void {
  useParticipantsStore.getState().reset()
  useSpeakingStore.getState().reset()
  useScreenShareStore.getState().reset()
  useAnnouncedLivesStore.getState().reset()
  useDrawingStore.getState().reset()
  useCameraStore.getState().reset()
  useConnectionQualityStore.getState().reset()
  useCallLockAccessStore.getState().clear()
  usePublishStore.getState().reset()
  useAudioOutputStore.getState().reset()
}

/**
 * O fim da chamada, num lugar só: qualquer volta da sessão a `idle` (saí, a outra pessoa desligou, o servidor encerrou)
 * larga a sala de eventos, zera os estados e desliga microfone, tela e câmera. Quem encerra só precisa de
 * `useCallSessionStore.reset()`.
 */
export function createCallTeardown({ media, ws, onIdle }: TeardownDeps) {
  let closing: Promise<void> = Promise.resolve()

  // Tela e câmera desligam antes de desconectar: sem isso a captura do Android fica presa.
  async function closeMedia(sharing: boolean, cameraOn: boolean): Promise<void> {
    if (sharing) await media.setScreenShareEnabled(false).catch(() => {})
    if (cameraOn) await media.setCameraEnabled(false).catch(() => {})
    await media.disconnect().catch(() => {})
  }

  function end(call: CallSession): void {
    const { sharing } = useScreenShareStore.getState()
    const { on } = useCameraStore.getState()
    if (call.phase === 'active' || call.phase === 'reconnecting') playOwnSound('exit', call.kind)
    onIdle()
    resetStores()
    if (call.callId) ws.unsubscribe(`call:${call.callId}`)
    closing = closeMedia(sharing, on)
  }

  const dispose = useCallSessionStore.subscribe((now, before) => {
    if (now.phase === 'idle' && before.phase !== 'idle') end(before)
  })

  return {
    /** Espera a mídia da última chamada desligar: a próxima só conecta depois. */
    settled: (): Promise<void> => closing,
    dispose
  }
}
