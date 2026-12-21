import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCallStore } from '../store/callStore'
import { useFriendNicknames } from '../../personalNotes/hooks/useFriendNames'
import { withServerNames } from '../../servers/lib/serverNames'
import { useIncomingCallStore, type IncomingCall } from '../store/incomingCallStore'
import { playSound, stopSound } from '../lib/sounds'
import { PhoneIcon, PhoneOffIcon } from '../../../shared/ui/icons'
import Button from '../../../shared/ui/Button'
// Avatar de quem está na chamada: o GIF segue a regra da call (ver CallAvatar).
import Avatar from './CallAvatar'
import GroupIcon from '../../friends/components/GroupIcon'
import StyledName from '../../profile/components/StyledName'

/** O toque repete enquanto a chamada toca (o som cabe no intervalo). */
const RING_INTERVAL_MS = 2000

/** Toque da chamada recebida: o som escolhido em Configurações → Notificações. */
function useRingtone(ringing: boolean): void {
  useEffect(() => {
    if (!ringing) return
    playSound('ring')
    const timer = setInterval(() => playSound('ring'), RING_INTERVAL_MS)
    return () => {
      clearInterval(timer)
      stopSound('ring')
    }
  }, [ringing])
}

/** O servidor para o toque em 45 s; se o aviso dele se perder, o app não toca para sempre. */
const RING_LIMIT_MS = 60_000

function useRingLimit(callId: string | null): void {
  useEffect(() => {
    if (!callId) return
    const timer = setTimeout(() => useIncomingCallStore.getState().clear(), RING_LIMIT_MS)
    return () => clearTimeout(timer)
  }, [callId])
}

/** Esc recusa, como fechar qualquer modal. */
function useEscapeToDecline(active: boolean, decline: () => void): void {
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') decline()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, decline])
}

interface CallerView {
  picture: React.ReactNode
  title: React.ReactNode
  subtitle: string
  hint: string
  /** A conversa que abre ao atender. */
  route: string
}

/** Quem aparece ligando: a pessoa da DM, ou o grupo com quem chamou. */
function callerView(call: IncomingCall, nicknames: Record<string, string> | undefined): CallerView {
  const { initiator, group } = call
  // Quem é meu amigo aparece pelo apelido que dei (o @ embaixo diz quem é).
  const [shown] = withServerNames([initiator], nicknames)
  if (group && call.conversationId) {
    return {
      picture: <GroupIcon id={call.conversationId} iconUrl={group.iconUrl} size={80} />,
      title: group.name,
      subtitle: `${shown.display_name} está ligando`,
      hint: 'Chamada em grupo…',
      route: `/dm/c/${call.conversationId}`
    }
  }
  return {
    picture: (
      <Avatar
        userId={initiator.id}
        name={shown.display_name}
        avatarUrl={initiator.avatar_url}
        decorationUrl={initiator.avatar_decoration_url}
        size={80}
        animate="always"
      />
    ),
    title: (
      <StyledName name={shown.display_name} userId={initiator.id} style={shown.name_style} />
    ),
    subtitle: `@${initiator.username}`,
    hint: 'Chamada de voz…',
    route: `/dm/${initiator.id}`
  }
}

/** A DM ou o grupo que toca para mim, por cima da call em que eu estiver: atender troca de call. */
function IncomingCallModal(): React.JSX.Element | null {
  const navigate = useNavigate()
  const call = useIncomingCallStore((s) => s.call)
  const acceptCall = useCallStore((s) => s.acceptCall)
  const declineCall = useCallStore((s) => s.declineCall)
  const nicknames = useFriendNicknames()

  useRingtone(call !== null)
  useRingLimit(call?.callId ?? null)
  useEscapeToDecline(call !== null, declineCall)

  if (!call) return null
  const { picture, title, subtitle, hint, route } = callerView(call, nicknames)

  const handleAccept = (): void => {
    // Estilo Discord: ao aceitar, abre a view de chamada na conversa.
    void acceptCall().then(() => navigate(route))
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="rounded-xl border border-subtle bg-modal shadow-2xl shadow-black/70 w-full max-w-sm p-8 text-center">
        <div className="mb-4 flex justify-center">{picture}</div>
        <p className="line-clamp-2 break-words text-ds-lg font-bold text-strong">{title}</p>
        <p className="mb-6 truncate text-ds-xs text-muted">{subtitle}</p>
        <p className="mb-6 animate-pulse text-ds-sm font-semibold text-secondary">{hint}</p>
        <div className="flex items-center justify-center gap-3">
          <Button variant="danger" onClick={declineCall} aria-label="Recusar chamada">
            <PhoneOffIcon className="h-5 w-5" />
          </Button>
          <Button variant="success" onClick={handleAccept} aria-label="Aceitar chamada" autoFocus>
            <PhoneIcon className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </div>
  )
}

export default IncomingCallModal
