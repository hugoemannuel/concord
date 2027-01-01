import { useEffect } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { usePullToRefresh } from '../../../shared/hooks/usePullToRefresh'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import type { MatchView } from '../api/salinhas'
import { useMatchActions, type MatchActions } from '../hooks/useMatchActions'
import { useManagingViewer } from '../hooks/useManagingViewer'
import { useSelectedServerStore } from '../../servers/store/selectedServerStore'
import { useServersStore } from '../../servers/store/serversStore'
import { filledCount, freeLabel, freeSeats, seatsOf, type Viewer } from '../lib/matches'
import { useSalinhasStore } from '../store/salinhasStore'
import { DuelSides } from './DuelSides'
import { MatchAction } from './MatchAction'
import { MatchManage } from './MatchManage'
import { MatchMeta } from './MatchMeta'
import { SeatList } from './SeatList'

function title(m: MatchView): string {
  return m.kind === 'vagas' ? m.game : `Duelo de ${m.game} · ${m.team_size} contra ${m.team_size}`
}

/** O conteúdo da partida (sem dados: testável sem store). */
export function MatchDetail({ match, missing, viewer, actions }: { match: MatchView | undefined; missing: boolean; viewer: Viewer; actions: MatchActions }) {
  if (!match) return <Text style={styles.muted}>{missing ? 'Esta partida não está mais disponível.' : 'Carregando…'}</Text>
  const vagas = match.kind === 'vagas'
  return (
    <>
      <View style={styles.titles}>
        <Text accessibilityRole="header" style={styles.game}>
          {title(match)}
        </Text>
        <Text style={styles.sub}>
          call {match.channel_name} da {match.server.name}
          {match.status === 'open' ? '' : ' · encerrada'}
        </Text>
      </View>
      <MatchMeta startsAt={match.starts_at} extra={vagas ? freeLabel(freeSeats(match)) : `${filledCount(match)} de ${match.team_size * 2} confirmados`} />
      {match.note ? <Text style={styles.sub}>{match.note}</Text> : null}
      {vagas ? null : <DuelSides a={match.server} b={match.challenger} />}
      <SeatList seats={seatsOf(match, 'a')} me={viewer.userId} />
      {vagas ? null : <SeatList seats={seatsOf(match, 'b')} me={viewer.userId} />}
      {match.status === 'open' ? (
        <View style={styles.actions}>
          <MatchAction match={match} viewer={viewer} actions={actions} />
          <MatchManage match={match} viewer={viewer} actions={actions} />
        </View>
      ) : null}
    </>
  )
}

/**
 * O servidor em que o meu cargo conta aqui: o da partida, se faço parte dele (remover a partida); senão, o que está
 * aberto no app (aceitar o desafio por ele).
 */
function useManagedServer(match: MatchView | undefined): string | null {
  const open = useSelectedServerStore((s) => s.serverId)
  const member = useServersStore((s) => s.servers.some((sv) => sv.id === match?.server.id))
  return member && match ? match.server.id : open
}

/** Tela da partida (canvas, tela 3), também aberta pelo link da DM. */
export function MatchScreen({ id, onBack }: { id: string; onBack: () => void }) {
  const match = useSalinhasStore((s) => s.byId[id])
  const missing = useSalinhasStore((s) => Boolean(s.missing[id]))
  const loadOne = useSalinhasStore((s) => s.loadOne)
  const viewer = useManagingViewer(useManagedServer(match))
  const actions = useMatchActions()
  const refreshControl = usePullToRefresh(() => loadOne(id))
  useEffect(() => {
    void loadOne(id)
  }, [id, loadOne])
  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
        <Text accessibilityRole="header" style={styles.headerTitle}>
          Salinhas em Jogo
        </Text>
      </View>
      <ScrollView testID="partida" refreshControl={refreshControl} contentContainerStyle={styles.content}>
        <MatchDetail match={match} missing={missing} viewer={viewer} actions={actions} />
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  headerTitle: { flex: 1, color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  content: { gap: spacing.lg, padding: spacing.lg },
  titles: { gap: spacing.xs },
  game: { color: colors.textStrong, fontSize: fontSize.xl, fontWeight: '700' },
  sub: { color: colors.textSecondary, fontSize: fontSize.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.sm },
  actions: { gap: spacing.sm }
})
