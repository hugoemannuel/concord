import { useAuthStore } from '../../auth/store/authStore'
import { useCallStore } from '../store/callStore'
import { personCamera } from '../lib/personFrames'

/** O meu id na chamada ('me' antes do login carregar, como no resto do palco). */
export function useMeId(): string {
  return useAuthStore((s) => s.user?.id ?? 'me')
}

/** A câmera ligada de uma pessoa na chamada (a minha é a local); null sem câmera ou sem pessoa. */
export function usePersonCamera(userId: string | null): MediaStream | null {
  const meId = useMeId()
  return useCallStore((s) =>
    userId ? personCamera(userId, meId, s.localCameraStream, s.videoStreams) : null
  )
}
