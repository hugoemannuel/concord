import { useCallback, useEffect, useState } from 'react'
import { FlatList, RefreshControl, StyleSheet } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, MAX_CONTENT_WIDTH, spacing } from '../../../shared/theme/tokens'
import { LoadFailed } from '../../../shared/ui/LoadFailed'
import { ModerationPanel } from '../../moderacao/components/team/ModerationPanel'
import { Loading, Notice } from '../../team/components/kit/LoadPane'
import { TabStrip } from '../../team/components/kit/TabStrip'
import { usePullRefresh } from '../../team/hooks/usePullRefresh'
import type { ReportItem, ReportStatusFilter, ReportTargetType } from '../api/reports'
import { useSalinhaReportsStore } from '../store/salinhaReportsStore'
import { ReportEvidenceCard } from './ReportEvidenceCard'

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

/** A fila no filtro escolhido, com o "buscando" e a falha. */
function useQueue(status: ReportStatusFilter, type: ReportTargetType | 'all') {
  const wanted = type === 'all' ? undefined : type
  // A fila guardada pode ser ainda a do filtro anterior: essa não aparece.
  const reports = useSalinhaReportsStore((s) => (s.activeFilter.status === status && s.activeFilter.target_type === wanted ? s.reports : null))
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(true)
  const load = useCallback(() => {
    setFailed(false)
    setBusy(true)
    useSalinhaReportsStore
      .getState()
      .load({ status, target_type: wanted })
      .catch(() => setFailed(true))
      .finally(() => setBusy(false))
  }, [status, wanted])
  useEffect(load, [load])
  useEffect(() => () => useSalinhaReportsStore.getState().close(), [])
  return { reports, failed, busy, load }
}

function useResolve(): { busyId: string | null; resolve: (id: string, action: 'resolved' | 'dismissed', note: string) => Promise<void> } {
  const [busyId, setBusyId] = useState<string | null>(null)
  const resolve = async (id: string, action: 'resolved' | 'dismissed', note: string): Promise<void> => {
    setBusyId(id)
    try {
      await useSalinhaReportsStore.getState().resolve(id, action, note)
      showToast(action === 'resolved' ? 'Denúncia marcada como resolvida.' : 'Denúncia arquivada.')
    } catch {
      showToast('Não foi possível atualizar a denúncia.', 'error')
    } finally {
      setBusyId(null)
    }
  }
  return { busyId, resolve }
}

/** A fila de denúncias enviadas direto à equipe da Salinha, com as ações do time em cada uma. */
export function SalinhaReportsQueue() {
  const [status, setStatus] = useState<ReportStatusFilter>('open')
  const [type, setType] = useState<ReportTargetType | 'all'>('all')
  const { reports, failed, busy, load } = useQueue(status, type)
  const { busyId, resolve } = useResolve()
  const pull = usePullRefresh(busy, load)

  // A ação muda a aba em que a denúncia está e a contagem.
  const changed = (): void => {
    void useSalinhaReportsStore.getState().loadSummary()
    load()
  }

  const renderItem = ({ item }: { item: ReportItem }) => (
    <ReportEvidenceCard report={item} busy={busyId === item.id} resolveLabel="Resolver sem punir" onResolve={(action, note) => resolve(item.id, action, note)}>
      <ModerationPanel report={item} onChanged={changed} />
    </ReportEvidenceCard>
  )

  const empty = reports === null ? <Loading /> : <Notice>{status === 'open' ? 'Nenhuma denúncia em aberto.' : 'Nenhuma denúncia encontrada.'}</Notice>
  return (
    <>
      <TabStrip label="Status" tabs={STATUS_TABS} active={status} onSelect={setStatus} />
      <TabStrip label="Tipo" tabs={TYPE_TABS} active={type} onSelect={setType} />
      <FlatList
        style={styles.fill}
        contentContainerStyle={styles.content}
        data={failed ? [] : (reports ?? [])}
        keyExtractor={(r) => r.id}
        renderItem={renderItem}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={failed ? <LoadFailed text="Não foi possível carregar as denúncias." onRetry={load} /> : empty}
        refreshControl={<RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} colors={[colors.brand]} progressBackgroundColor={colors.bgFloating} />}
      />
    </>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', gap: spacing.md, padding: spacing.lg }
})
