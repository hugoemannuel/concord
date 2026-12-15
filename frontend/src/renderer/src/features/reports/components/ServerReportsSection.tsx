import { useEffect, useState } from 'react'
import router from '../../../app/router'
import Button from '../../../shared/ui/Button'
import { PersonListSkeleton } from '../../../shared/ui/skeleton/layouts'
import { useServerSettingsStore } from '../../servers/store/serverSettingsStore'
import { useServerStore } from '../../servers/store/serverStore'
import type { ReportItem, ReportStatus } from '../api/reports'
import {
  canDeleteReportedMessage,
  deleteReportedMessage,
  resolveServerReportAction
} from '../lib/reportActions'
import { useServerReportsStore } from '../store/serverReportsStore'
import ReportEvidenceCard from './ReportEvidenceCard'

const STATUS_TABS: { id: ReportStatus; label: string }[] = [
  { id: 'open', label: 'Em aberto' },
  { id: 'resolved', label: 'Resolvidas' },
  { id: 'dismissed', label: 'Arquivadas' }
]

function ServerReportRow({
  report,
  serverId,
  busy,
  onBusy
}: {
  report: ReportItem
  serverId: string
  busy: boolean
  onBusy: (id: string | null) => void
}): React.JSX.Element {
  const handleResolve = async (action: 'resolved' | 'dismissed', note: string): Promise<void> => {
    onBusy(report.id)
    await resolveServerReportAction(
      useServerReportsStore.getState().resolve,
      serverId,
      report.id,
      action,
      note
    )
    onBusy(null)
  }

  const handleJump = (): void => {
    if (!report.channel_id) return
    useServerSettingsStore.getState().close()
    void router.navigate(`/servers/${serverId}/channels/${report.channel_id}`)
  }

  const handleDelete = async (): Promise<void> => {
    onBusy(report.id)
    await deleteReportedMessage(report)
    onBusy(null)
  }

  return (
    <ReportEvidenceCard
      report={report}
      busy={busy}
      onResolve={handleResolve}
      onJumpToMessage={report.channel_id ? handleJump : undefined}
      onDeleteMessage={canDeleteReportedMessage(report) ? () => void handleDelete() : undefined}
    />
  )
}

/** Configurações do servidor › Denúncias (somente dono e Administrador). */
function ServerReportsSection(): React.JSX.Element | null {
  const serverId = useServerStore((s) => s.currentServer?.id)
  const list = useServerReportsStore((s) => (serverId ? s.byServer[serverId] : undefined))
  const [status, setStatus] = useState<ReportStatus>('open')
  const [failed, setFailed] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!serverId) return
    setFailed(false)
    useServerReportsStore
      .getState()
      .load(serverId, { status })
      .catch(() => setFailed(true))
  }, [serverId, status, attempt])

  if (!serverId) return null

  return (
    <div className="flex flex-col gap-4">
      <p className="text-ds-sm text-secondary">
        Denúncias de mensagens e perfis enviadas aos administradores deste servidor.
      </p>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filtrar denúncias por status">
        {STATUS_TABS.map((tab) => (
          <Button
            key={tab.id}
            size="sm"
            variant={status === tab.id ? 'primary' : 'ghost'}
            onClick={() => setStatus(tab.id)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {failed ? (
        <div className="flex flex-col items-start gap-3">
          <p className="text-ds-sm text-muted">Não foi possível carregar as denúncias.</p>
          <Button variant="ghost" onClick={() => setAttempt((n) => n + 1)}>
            Tentar de novo
          </Button>
        </div>
      ) : !list ? (
        <PersonListSkeleton count={3} />
      ) : list.length === 0 ? (
        <p className="text-ds-sm text-muted">
          {status === 'open' ? 'Nenhuma denúncia em aberto.' : 'Nenhuma denúncia encontrada.'}
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {list.map((rep) => (
            <ServerReportRow
              key={rep.id}
              report={rep}
              serverId={serverId}
              busy={busyId === rep.id}
              onBusy={setBusyId}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default ServerReportsSection
