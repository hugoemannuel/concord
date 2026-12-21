import { PhoneIcon } from '../../../shared/ui/icons'
import { useGroupCall, useInGroupCall } from '../hooks/useGroupCall'
import { peopleCount } from '../lib/groupCalls'
import { joinGroupCall } from '../store/groupCallActions'

/** Na lista de conversas: o grupo está em chamada, com quantos. Clicar entra (e abre a conversa). */
function ConversationCallBadge({ conversationId }: { conversationId: string }): React.JSX.Element | null {
  const call = useGroupCall(conversationId)
  const inCall = useInGroupCall(conversationId)
  if (!call) return null
  const count = call.participants.length
  const label = inCall
    ? `Você está na chamada: ${peopleCount(count)}`
    : `Entrar na chamada: ${peopleCount(count)}`
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={inCall}
      // Sem parar o clique: a linha também abre a conversa.
      onClick={() => void joinGroupCall(conversationId, call.callId)}
      onKeyDown={(e) => e.stopPropagation()}
      className="focus-ring relative flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-ds-xs font-semibold text-success hover:bg-success/25 disabled:cursor-default pointer-coarse:min-h-10 pointer-coarse:px-3"
    >
      <PhoneIcon size={12} />
      {count}
    </button>
  )
}

export default ConversationCallBadge
