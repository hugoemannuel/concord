import { useRouter } from 'expo-router'
import { useEffect } from 'react'
import { Linking } from 'react-native'
import { CallScreen } from '../../src/features/call/components/CallScreen'
import { callController } from '../../src/features/call/lib/callRuntime'
import { LiveCamera } from '../../src/features/call/lib/livekitCamera'
import { LiveScreen } from '../../src/features/call/lib/livekitScreen'
import { useAuthStore } from '../../src/features/auth/store/authStore'
import { useCallSessionStore } from '../../src/features/call/store/callSessionStore'
import { GuestVisitView } from '../../src/features/guests/components/GuestVisitView'
import { useGuestMedia } from '../../src/features/guests/hooks/useGuestMedia'
import { useCallVisit } from '../../src/features/guests/hooks/useGuestVisits'

export default function CallRoute() {
  const router = useRouter()
  const idle = useCallSessionStore((s) => s.phase === 'idle')
  const meId = useAuthStore((s) => s.user?.id)
  const visit = useCallVisit()
  const guestMedia = useGuestMedia()

  // A chamada acabou (ou nunca existiu): não deixa uma tela vazia aberta.
  useEffect(() => {
    if (idle) router.back()
  }, [idle, router])

  // Visitante com conta: só o que o convite deu, sem as ações do servidor.
  if (visit) return <GuestVisitView visit={visit} media={guestMedia} onBack={() => router.back()} />
  return (
    <CallScreen
      onBack={() => router.back()}
      onLeave={() => void callController.leave()}
      onOpenSettings={() => void Linking.openSettings()}
      onToggleShare={() => void callController.toggleScreenShare()}
      onWatch={(userId) => callController.watchScreen(userId)}
      renderScreen={(userId) => <LiveScreen userId={userId} />}
      onToggleCamera={() => void callController.toggleCamera()}
      onFlipCamera={() => void callController.flipCamera()}
      renderCamera={(userId) => <LiveCamera userId={userId} mirror={userId === meId} />}
    />
  )
}
