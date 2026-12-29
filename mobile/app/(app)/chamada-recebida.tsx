import { useRouter } from 'expo-router'
import { useState } from 'react'
import { IncomingCallScreen } from '../../src/features/call/components/IncomingCallScreen'
import { useCloseWhen } from '../../src/features/call/hooks/useCloseWhen'
import { callController } from '../../src/features/call/lib/callRuntime'
import { useIncomingCallStore } from '../../src/features/call/store/incomingCallStore'

export default function IncomingCallRoute() {
  const router = useRouter()
  const ringing = useIncomingCallStore((s) => s.call !== null)

  const [accepted, setAccepted] = useState(false)

  // Quem ligou desistiu (ou outro aparelho atendeu): fecha a tela de atender. Atendi: a da chamada entra no lugar dela.
  useCloseWhen(!ringing && !accepted)

  return (
    <IncomingCallScreen
      onAccept={() => {
        setAccepted(true)
        router.replace('/chamada')
        void callController.acceptIncoming()
      }}
      onDecline={() => callController.declineIncoming()}
    />
  )
}
