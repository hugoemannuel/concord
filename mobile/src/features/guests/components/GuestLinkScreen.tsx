import { ActivityIndicator } from 'react-native'
import { colors } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { useAuthStore } from '../../auth/store/authStore'
import { usePendingLinkStore } from '../../links/store/pendingLinkStore'
import type { GuestPreview } from '../api/guestInvites'
import { useGuestPreview } from '../hooks/useGuestPreview'
import type { VisitDestination } from '../hooks/useGuestVisitJoin'
import { GUEST_COPY } from '../lib/guestCopy'
import { validGuestToken } from '../lib/guestLink'
import { useGuestSessionStore } from '../store/guestSessionStore'
import { GuestCallScreen } from './GuestCallScreen'
import { GuestCard, GuestText } from './GuestCard'
import { GuestEnded } from './GuestEnded'
import { GuestJoinForm } from './GuestJoinForm'
import type { GuestMedia } from './GuestStage'
import { GuestVisitConfirm } from './GuestVisitConfirm'

interface GuestLinkScreenProps {
  token: string
  media: GuestMedia
  /** Com conta: entrou como visitante ou já é membro. */
  onJoined: (to: VisitDestination) => void
  /** Volta ao app (com conta) ou ao login. */
  onClose: () => void
  onSignIn: () => void
  onCreateAccount: () => void
}

/** Link que não vale mais (ou sem internet, com "Tentar de novo"). */
function Unavailable({ message, onRetry, onClose }: { message: string; onRetry?: () => void; onClose: () => void }) {
  return (
    <GuestCard title={GUEST_COPY.unavailableTitle}>
      <GuestText>{message}</GuestText>
      {onRetry ? <Button title={GUEST_COPY.retry} onPress={onRetry} /> : null}
      <Button title={GUEST_COPY.goHome} variant="secondary" onPress={onClose} />
    </GuestCard>
  )
}

function Invited({ token, preview, onJoined, onClose, onSignIn }: Omit<GuestLinkScreenProps, 'media' | 'onCreateAccount'> & { preview: GuestPreview }) {
  const hasAccount = useAuthStore((s) => s.status === 'signedIn')
  if (hasAccount) return <GuestVisitConfirm token={token} preview={preview} onJoined={onJoined} onClose={onClose} />
  // Depois do login, o link abre de novo sozinho (features/links).
  const signIn = (): void => {
    usePendingLinkStore.getState().set(`/visitante/${token}`)
    onSignIn()
  }
  return <GuestJoinForm token={token} preview={preview} onSignIn={signIn} />
}

function Invitation(props: Omit<GuestLinkScreenProps, 'media' | 'onCreateAccount'>) {
  const { state, retry } = useGuestPreview(props.token)
  if (state.status === 'ready') return <Invited {...props} preview={state.preview} />
  if (state.status === 'error') return <Unavailable message={state.message} onRetry={state.canRetry ? retry : undefined} onClose={props.onClose} />
  return (
    <GuestCard>
      <ActivityIndicator accessibilityLabel="Carregando convite" color={colors.textMuted} size="large" />
    </GuestCard>
  )
}

/** /visitante/<token>: sem conta, o convite e depois só a call; com conta, a confirmação e a visita dentro do app. */
export function GuestLinkScreen({ media, onCreateAccount, ...rest }: GuestLinkScreenProps) {
  const { link, pass, ended } = useGuestSessionStore()
  if (!validGuestToken(rest.token)) return <Unavailable message={GUEST_COPY.unavailable} onClose={rest.onClose} />
  if (link === rest.token && ended) return <GuestEnded reason={ended} onCreateAccount={onCreateAccount} onSignIn={rest.onSignIn} />
  if (link === rest.token && pass) return <GuestCallScreen pass={pass} media={media} />
  return <Invitation {...rest} />
}
