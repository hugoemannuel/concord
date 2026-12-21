import { useState } from 'react'
import { PhoneIcon } from '../../../shared/ui/icons'
import Button from '../../../shared/ui/Button'
import { useGroupCall } from '../hooks/useGroupCall'
import { peopleCount } from '../lib/groupCalls'
import { joinGroupCall } from '../store/groupCallActions'

/** Aviso na conversa do grupo de que há uma chamada em andamento, com o Entrar. */
function GroupCallBanner({ conversationId }: { conversationId: string }): React.JSX.Element | null {
  const call = useGroupCall(conversationId)
  const [joining, setJoining] = useState(false)
  if (!call) return null
  const join = (): void => {
    setJoining(true)
    void joinGroupCall(conversationId, call.callId).finally(() => setJoining(false))
  }
  return (
    <div
      role="status"
      className="flex shrink-0 items-center gap-3 border-b border-success/40 bg-success/10 px-4 py-2"
    >
      <span className="shrink-0 text-success">
        <PhoneIcon size={20} />
      </span>
      <p className="min-w-0 flex-1 text-ds-sm text-normal">
        <span className="font-medium text-strong">Chamada em andamento</span>
        {' · '}
        {peopleCount(call.participants.length)}
      </p>
      <Button size="sm" variant="success" loading={joining} onClick={join} className="max-sm:min-h-10">
        Entrar
      </Button>
    </div>
  )
}

export default GroupCallBanner
