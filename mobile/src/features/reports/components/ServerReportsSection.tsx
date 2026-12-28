import { router } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import type { ReportItem, ReportStatus } from '../api/reports'
import { canDeleteReportedMessage, deleteReportedMessage, resolveServerReportAction } from '../lib/reportActions'
import { openReportedMessage } from '../lib/openReportedMessage'
import { useServerReportsStore } from '../store/serverReportsStore'
import { ReportEvidenceCard } from './ReportEvidenceCard'

const STATUS_TABS: { id: ReportStatus; label: string }[] = [
  { id: 'open', label: 'Em aberto' },
  { id: 'resolved', label: 'Resolvidas' },
  { id: 'dismissed', label: 'Arquivadas' }
]

function ReportsBody({
  failed,
  loading,
  list,
  status,
  busyId,
  onRetry,
  onResolve,
  onJump,
  onDelete
}: {
  failed: boolean
  loading: boolean
  list: ReportItem[] | undefined
  status: ReportStatus
  busyId: string | null
  onRetry: () => void
  onResolve: (id: string, action: 'resolved' | 'dismissed', note: string) => Promise<void>
  onJump: (rep: ReportItem) => void
  onDelete: (rep: ReportItem) => Promise<void>
}) {
  if (failed) {
    return (
      <View style={styles.stateBox}>
        <Text style={styles.muted}>Não foi possível carregar as denúncias.</Text>
        <Button title="Tentar de novo" variant="secondary" onPress={onRetry} />
      </View>
    )
  }
  if (loading && !list) {
    return <Text style={styles.muted}>Carregando denúncias…</Text>
  }
  if (!list || list.length === 0) {
    return (
      <Text style={styles.muted}>
        {status === 'open' ? 'Nenhuma denúncia em aberto.' : 'Nenhuma denúncia encontrada.'}
      </Text>
    )
  }
  return (
    <View style={styles.list}>
      {list.map((rep) => (
        <ReportEvidenceCard
          key={rep.id}
          report={rep}
          busy={busyId === rep.id}
          onResolve={(action, note) => onResolve(rep.id, action, note)}
          onJumpToMessage={rep.channel_id ? () => onJump(rep) : undefined}
          onDeleteMessage={canDeleteReportedMessage(rep) ? () => void onDelete(rep) : undefined}
        />
      ))}
    </View>
  )
}

/** Configurações do servidor › Denúncias (somente dono e Administrador). */
export function ServerReportsSection({ serverId }: { serverId: string }) {
  const list = useServerReportsStore((s) => s.byServer[serverId])
  const [status, setStatus] = useState<ReportStatus>('open')
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  const refresh = useCallback(() => {
    setLoading(true)
    setFailed(false)
    useServerReportsStore
      .getState()
      .load(serverId, { status })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false))
  }, [serverId, status, attempt])

  useEffect(() => {
    refresh()
  }, [refresh])

  const handleResolve = async (reportId: string, action: 'resolved' | 'dismissed', note: string): Promise<void> => {
    setBusyId(reportId)
    await resolveServerReportAction(useServerReportsStore.getState().resolve, serverId, reportId, action, note)
    setBusyId(null)
  }

  const handleDelete = async (rep: ReportItem): Promise<void> => {
    setBusyId(rep.id)
    await deleteReportedMessage(rep)
    setBusyId(null)
  }

  return (
    <View style={styles.container}>
      <Text style={styles.intro}>
        Denúncias de mensagens e perfis enviadas aos administradores deste servidor.
      </Text>
      <View style={styles.tabs}>
        {STATUS_TABS.map((tab) => (
          <View key={tab.id} style={styles.tabBtn}>
            <Button
              title={tab.label}
              variant={status === tab.id ? 'primary' : 'secondary'}
              onPress={() => setStatus(tab.id)}
            />
          </View>
        ))}
      </View>
      <ReportsBody
        failed={failed}
        loading={loading}
        list={list}
        status={status}
        busyId={busyId}
        onRetry={() => setAttempt((n) => n + 1)}
        onResolve={handleResolve}
        onJump={(rep) => void openReportedMessage(rep, serverId, (route) => router.push(route as never))}
        onDelete={handleDelete}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: { gap: spacing.lg },
  intro: { color: colors.textSecondary, fontSize: fontSize.sm },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tabBtn: { flexGrow: 1, flexBasis: 96 },
  stateBox: { gap: spacing.md, alignItems: 'flex-start' },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  list: { gap: spacing.md }
})
