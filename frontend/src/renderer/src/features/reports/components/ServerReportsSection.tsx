import { useEffect, useState } from 'react'
import router from '../../../app/router'
import { showToast } from '../../../shared/store/toastStore'
import Button from '../../../shared/ui/Button'
import { PersonListSkeleton } from '../../../shared/ui/skeleton/layouts'
import { deleteChannelMessage } from '../../chat/api/messages'
import { useServerSettingsStore } from '../../servers/store/serverSettingsStore'
import { useServerStore } from '../../servers/store/serverStore'
import type { ReportItem, ReportStatus } from '../api/reports'
import { useServerReportsStore } from '../store/serverReportsStore'
import ReportEvidenceCard from './ReportEvidenceCard'

const STATUS_TABS: { id: ReportStatus; label: string }[] = [
  { id: 'open', label: 'Em aberto' },
  { id: 'resolved', label: 'Resolvidas' },
  { id: 'dismissed', label: 'Arquivadas' }
]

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

  const resolveItem = async (
    rep: ReportItem,
    action: 'resolved' | 'dismissed',
    note: string
  ): Promise<void> => {
    setBusyId(rep.id)
    try {
      await useServerReportsStore.getState().resolve(serverId, rep.id, action, note)
      showToast.success(
        action === 'resolved' ? 'Denúncia marcada como resolvida.' : 'Denúncia arquivada.'
      )
    } catch {
      showToast.error('Não foi possível atualizar a denúncia.')
    } finally {
      setBusyId(null)
    }
  }

  const jumpToMessage = (rep: ReportItem): void => {
    if (!rep.channel_id) return
    useServerSettingsStore.getState().close()
    void router.navigate(`/servers/${serverId}/channels/${rep.channel_id}`)
  }

  const removeMessage = async (rep: ReportItem): Promise<void> => {
    if (!rep.channel_id || !rep.message_id) return
    setBusyId(rep.id)
    try {
      await deleteChannelMessage(rep.channel_id, rep.message_id)
      showToast.success('Mensagem excluída.')
    } catch {
      showToast.error('Não foi possível excluir a mensagem.')
    } finally {
      setBusyId(null)
    }
  }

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
            <ReportEvidenceCard
              key={rep.id}
              report={rep}
              busy={busyId === rep.id}
              onResolve={(action, note) => resolveItem(rep, action, note)}
              onJumpToMessage={rep.channel_id ? () => jumpToMessage(rep) : undefined}
              onDeleteMessage={
                rep.status === 'open' && rep.channel_id && rep.message_id
                  ? () => void removeMessage(rep)
                  : undefined
              }
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default ServerReportsSection
