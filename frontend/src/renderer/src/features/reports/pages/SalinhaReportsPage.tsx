import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { showToast } from '../../../shared/store/toastStore'
import Button from '../../../shared/ui/Button'
import { FlagIcon } from '../../../shared/ui/icons'
import { PersonListSkeleton } from '../../../shared/ui/skeleton/layouts'
import ModerationPanel from '../../moderacao/components/ModerationPanel'
import { HUB_PATH } from '../../improvements/lib/hub'
import type { ReportItem, ReportStatusFilter, ReportTargetType } from '../api/reports'
import ReportEvidenceCard from '../components/ReportEvidenceCard'
import { useSalinhaReportsStore } from '../store/salinhaReportsStore'

const STATUS_TABS: { id: ReportStatusFilter; label: string }[] = [
  { id: 'open', label: 'Em aberto' },
  { id: 'waiting', label: 'Aguardando resposta' },
  { id: 'resolved', label: 'Resolvidas' },
  { id: 'dismissed', label: 'Arquivadas' }
]

const TYPE_TABS: { id: ReportTargetType | 'all'; label: string }[] = [
  { id: 'all', label: 'Todas' },
  { id: 'message', label: 'Mensagens' },
  { id: 'profile', label: 'Perfis' },
  { id: 'server', label: 'Servidores' }
]

export function SalinhaReportsView(): React.JSX.Element {
  const reports = useSalinhaReportsStore((s) => s.reports)
  const [status, setStatus] = useState<ReportStatusFilter>('open')
  const [targetType, setTargetType] = useState<ReportTargetType | 'all'>('all')
  const [failed, setFailed] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    setFailed(false)
    useSalinhaReportsStore
      .getState()
      .load({
        status,
        target_type: targetType === 'all' ? undefined : targetType
      })
      .catch(() => setFailed(true))
  }, [status, targetType, attempt])

  const handleResolve = async (
    rep: ReportItem,
    action: 'resolved' | 'dismissed',
    note: string
  ): Promise<void> => {
    setBusyId(rep.id)
    try {
      await useSalinhaReportsStore.getState().resolve(rep.id, action, note)
      showToast.success(
        action === 'resolved' ? 'Denúncia marcada como resolvida.' : 'Denúncia arquivada.'
      )
    } catch {
      showToast.error('Não foi possível atualizar a denúncia.')
    } finally {
      setBusyId(null)
    }
  }

  // A fila inteira: a ação muda a aba em que a denúncia está e a contagem.
  const refresh = (): void => {
    const store = useSalinhaReportsStore.getState()
    void store.loadSummary()
    setAttempt((n) => n + 1)
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-primary text-strong">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-subtle px-4">
        <FlagIcon className="size-6 text-danger" />
        <h1 className="text-ds-md font-bold text-strong">Denúncias</h1>
      </header>
      <main className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto flex max-w-4xl flex-col gap-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Status">
              {STATUS_TABS.map((tab) => (
                <Button
                  key={tab.id}
                  size="sm"
                  variant={status === tab.id ? 'contrast' : 'ghost'}
                  onClick={() => setStatus(tab.id)}
                >
                  {tab.label}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Tipo">
              {TYPE_TABS.map((tab) => (
                <Button
                  key={tab.id}
                  size="sm"
                  variant={targetType === tab.id ? 'secondary' : 'ghost'}
                  onClick={() => setTargetType(tab.id)}
                >
                  {tab.label}
                </Button>
              ))}
            </div>
          </div>

          {failed ? (
            <div className="flex flex-col items-start gap-3">
              <p className="text-ds-sm text-muted">Não foi possível carregar as denúncias.</p>
              <Button variant="ghost" onClick={() => setAttempt((n) => n + 1)}>
                Tentar de novo
              </Button>
            </div>
          ) : !reports ? (
            <PersonListSkeleton count={3} />
          ) : reports.length === 0 ? (
            <p className="text-ds-sm text-muted">
              {status === 'open' ? 'Nenhuma denúncia em aberto.' : 'Nenhuma denúncia encontrada.'}
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              {reports.map((rep) => (
                <ReportEvidenceCard
                  key={rep.id}
                  report={rep}
                  busy={busyId === rep.id}
                  resolveLabel="Resolver sem punir"
                  onResolve={(action, note) => handleResolve(rep, action, note)}
                >
                  <ModerationPanel report={rep} onChanged={refresh} />
                </ReportEvidenceCard>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

/** Tela do time tech para analisar denúncias enviadas diretamente à Salinha. */
function SalinhaReportsPage(): React.JSX.Element | null {
  const summaryLoaded = useSalinhaReportsStore((s) => s.summaryLoaded)
  const canManage = useSalinhaReportsStore((s) => s.canManage)

  useEffect(() => {
    if (!summaryLoaded) void useSalinhaReportsStore.getState().loadSummary()
  }, [summaryLoaded])

  if (!summaryLoaded) return null
  return canManage ? <SalinhaReportsView /> : <Navigate to={HUB_PATH} replace />
}

export default SalinhaReportsPage
