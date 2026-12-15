import { useEffect, useState } from 'react'
import { useServerStore } from '../../servers/store/serverStore'
import { PersonListSkeleton } from '../../../shared/ui/skeleton/layouts'
import Button from '../../../shared/ui/Button'
import type { PendingJoinRequest } from '../api/joinRequests'
import { acceptRequest, refuseRequest } from '../lib/joinRequestDecisions'
import { useJoinRequestsStore } from '../store/joinRequestsStore'
import JoinRequestList from './JoinRequestList'

/** Configurações › Pedidos de entrada: quem viu o servidor no rank e pediu para entrar. */
function JoinRequestsSection(): React.JSX.Element | null {
  const serverId = useServerStore((s) => s.currentServer?.id)
  const requests = useJoinRequestsStore((s) => (serverId ? s.pending[serverId] : undefined))
  const [failed, setFailed] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!serverId) return
    useJoinRequestsStore.getState().load(serverId).catch(() => setFailed(true))
  }, [serverId, attempt])

  if (!serverId) return null
  if (failed) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-ds-sm text-muted">Não foi possível carregar os pedidos de entrada.</p>
        <Button
          variant="ghost"
          onClick={() => {
            setFailed(false)
            setAttempt((n) => n + 1)
          }}
        >
          Tentar de novo
        </Button>
      </div>
    )
  }
  if (!requests) return <PersonListSkeleton count={3} />

  const answer = (fn: typeof acceptRequest) => async (r: PendingJoinRequest) => {
    setBusyId(r.id)
    await fn(serverId, r)
    setBusyId(null)
  }
  return (
    <div className="flex flex-col gap-4">
      <p className="text-ds-sm text-secondary">Pessoas que viram o servidor no rank global e pediram para entrar.</p>
      <JoinRequestList
        serverId={serverId}
        requests={requests}
        busyId={busyId}
        now={new Date()}
        onAccept={(r) => void answer(acceptRequest)(r)}
        onRefuse={(r) => void answer(refuseRequest)(r)}
      />
    </div>
  )
}

export default JoinRequestsSection
