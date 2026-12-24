import { useState } from 'react'
import type { JoinStatus } from '../api/joinRequests'
import { useJoinStatus } from '../hooks/useJoinStatus'
import { cancelRequest, requestToJoin } from '../lib/joinActions'
import { joinActionView } from '../lib/joinStatus'
import { JoinRequestFooter } from './JoinRequestFooter'

/** Pedir para entrar no servidor aberto; quem é membro ou está banido não vê nada. */
export function JoinRequestAction({ serverId, serverName }: { serverId: string; serverName: string }) {
  const [status, setStatus] = useJoinStatus(serverId)
  const [busy, setBusy] = useState(false)
  const run = async (action: () => Promise<JoinStatus | null>): Promise<void> => {
    setBusy(true)
    const next = await action()
    setBusy(false)
    if (next) setStatus(next)
  }
  return <JoinRequestFooter view={joinActionView(status, new Date())} busy={busy} onRequest={() => void run(() => requestToJoin(serverId, serverName))} onCancel={() => void run(() => cancelRequest(serverId))} />
}
