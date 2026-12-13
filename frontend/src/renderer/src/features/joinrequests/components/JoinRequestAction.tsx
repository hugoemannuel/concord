import { useState } from 'react'
import { useJoinStatus } from '../hooks/useJoinStatus'
import { cancelRequest, requestToJoin } from '../lib/joinActions'
import { joinActionView } from '../lib/joinStatus'
import JoinRequestFooter from './JoinRequestFooter'

/** Pedir para entrar no servidor do perfil aberto; quem é membro ou está banido não vê nada. */
function JoinRequestAction({ serverId, serverName }: { serverId: string; serverName: string }): React.JSX.Element | null {
  const [status, setStatus] = useJoinStatus(serverId)
  const [busy, setBusy] = useState(false)
  const run = async (action: () => Promise<typeof status>): Promise<void> => {
    setBusy(true)
    const next = await action()
    setBusy(false)
    if (next) setStatus(next)
  }
  return (
    <JoinRequestFooter
      view={joinActionView(status, new Date())}
      busy={busy}
      onRequest={() => void run(() => requestToJoin(serverId, serverName))}
      onCancel={() => void run(() => cancelRequest(serverId))}
    />
  )
}

export default JoinRequestAction
