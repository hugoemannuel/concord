import { useMemo } from 'react'
import { Linking } from 'react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { callController } from '../../call/lib/callRuntime'
import { LiveCamera } from '../../call/lib/livekitCamera'
import { LiveScreen } from '../../call/lib/livekitScreen'
import type { GuestMedia } from '../components/GuestStage'

/** A mídia de verdade (LiveKit) da tela do visitante; as rotas passam, e os testes usam uma falsa. */
export function useGuestMedia(): GuestMedia {
  const meId = useAuthStore((s) => s.user?.id)
  return useMemo(
    () => ({
      onLeave: () => void callController.leave(),
      onOpenSettings: () => void Linking.openSettings(),
      onToggleShare: () => void callController.toggleScreenShare(),
      onWatch: (userId) => callController.watchScreen(userId),
      onStopWatching: (userId) => callController.stopWatching(userId),
      renderScreen: (userId) => <LiveScreen userId={userId} />,
      onToggleCamera: () => void callController.toggleCamera(),
      onFlipCamera: () => void callController.flipCamera(),
      renderCamera: (userId) => <LiveCamera userId={userId} mirror={userId === meId} />
    }),
    [meId]
  )
}
