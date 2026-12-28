import { useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { onWsEvent } from '../../../shared/api/ws'
import { colors, spacing } from '../../../shared/theme/tokens'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { JoinRequestAction } from '../../joinrequests/components/JoinRequestAction'
import { ReportServerLookItem } from '../../reports/components/ReportServerLookItem'
import { ReportSheet } from '../../reports/components/ReportSheet'
import type { ServerReportTarget } from '../../reports/lib/reportMeta'
import { useServerLevelLive } from '../../serverlevel/hooks/useServerLevelLive'
import { useServerCard } from '../hooks/useServerCard'
import { handleServerProfileEvent, type ServerProfileEventDeps } from '../lib/serverProfileEvents'
import { useServerCardStore } from '../store/serverCardStore'
import { useServerProfileStore } from '../store/serverProfileStore'
import { useServerTagStore } from '../store/serverTagStore'
import { LockedServerCard, ServerCardView } from './ServerCardView'

const deps: ServerProfileEventDeps = {
  setProfile: (serverId, profile) => useServerProfileStore.getState().setProfile(serverId, profile),
  refreshServerTag: (serverId) => useServerTagStore.getState().refreshServer(serverId),
  setUserTag: (userId, tag, left) => useServerTagStore.getState().setUserTag(userId, tag, left)
}

function CardContent({ serverId, onReport }: { serverId: string; onReport: (target: ServerReportTarget) => void }) {
  const state = useServerCard(serverId)
  if (state.status === 'loading') return <ActivityIndicator accessibilityLabel="Carregando o cartão do servidor" color={colors.textMuted} />
  // Erro de rede também não revela nada.
  if (state.status !== 'ready') return <LockedServerCard />
  return (
    <View style={styles.content}>
      <ServerCardView card={state.card} />
      <JoinRequestAction serverId={serverId} serverName={state.card.name ?? 'o servidor'} />
      <ReportServerLookItem serverId={serverId} card={state.card} onReport={onReport} />
    </View>
  )
}

/** Perfil, tag e nível dos servidores em tempo real, e o cartão aberto pela tag ou pelo menu. Montado uma vez. */
export function ServerProfileHost() {
  useServerLevelLive()
  useEffect(() => onWsEvent((event) => handleServerProfileEvent(event, deps)), [])
  const serverId = useServerCardStore((s) => s.serverId)
  const close = useServerCardStore((s) => s.close)
  const [report, setReport] = useState<ServerReportTarget | null>(null)
  if (report) return <ReportSheet target={report} onClose={() => setReport(null)} />
  if (!serverId) return null
  const startReport = (target: ServerReportTarget): void => {
    close()
    setReport(target)
  }
  return (
    <ModalSheet title="Perfil do servidor" onClose={close}>
      <CardContent key={serverId} serverId={serverId} onReport={startReport} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({ content: { gap: spacing.md } })
