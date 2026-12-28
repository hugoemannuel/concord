import { useEffect } from 'react'
import { Button } from '../../../shared/ui/Button'
import { useAuthStore } from '../../auth/store/authStore'
import { callController } from '../../call/lib/callRuntime'
import { endedTexts, GUEST_COPY } from '../lib/guestCopy'
import { useGuestSessionStore } from '../store/guestSessionStore'
import { GuestCard, GuestText } from './GuestCard'

/** Sai da call e descarta a sessão de visitante (nesta ordem: o aviso de saída ainda vai pela conexão dela). */
async function discardSession(): Promise<void> {
  await callController.leave()
  if (useAuthStore.getState().status === 'guest') await useAuthStore.getState().signOut()
}

interface GuestEndedProps {
  reason: string
  onCreateAccount: () => void
  onSignIn: () => void
}

/** A tela final do visitante sem conta (saiu ou o acesso acabou): oferece criar conta ou entrar. */
export function GuestEnded({ reason, onCreateAccount, onSignIn }: GuestEndedProps) {
  useEffect(() => void discardSession(), [])
  const go = (open: () => void) => () => {
    useGuestSessionStore.getState().clear()
    open()
  }
  const { title, body } = endedTexts(reason)
  return (
    <GuestCard title={title}>
      <GuestText>{body}</GuestText>
      <GuestText>{GUEST_COPY.finalPitch}</GuestText>
      <Button title={GUEST_COPY.createAccount} onPress={go(onCreateAccount)} />
      <Button title={GUEST_COPY.signIn} variant="secondary" onPress={go(onSignIn)} />
    </GuestCard>
  )
}
