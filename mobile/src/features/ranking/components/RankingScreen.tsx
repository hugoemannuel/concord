import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { usePullToRefresh } from '../../../shared/hooks/usePullToRefresh'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { JoinRequestSheet } from '../../joinrequests/components/JoinRequestSheet'
import { OfficialServerButton } from '../../oficial/components/OfficialServerButton'
import type { ServerRankingEntry } from '../api/serverRanking'
import type { RankingTab } from '../lib/serverRanking'
import { useRankingStore } from '../store/rankingStore'
import { useServerRankingStore } from '../store/serverRankingStore'
import { MyRankBar, PeopleRankingContent } from './PeopleRankingList'
import { RankingTabs } from './RankingTabs'
import { ServerRankingContent, ServerRankingFooter } from './ServerRankingList'

/** Aba Pessoas: o rank de pessoas, como sempre foi. */
function PeopleTab({ onOpenProfile }: { onOpenProfile: (userId: string) => void }) {
  const ranking = useRankingStore((s) => s.ranking)
  const loading = useRankingStore((s) => s.loading)
  const error = useRankingStore((s) => s.error)
  const fetch = useRankingStore((s) => s.fetch)
  const refreshControl = usePullToRefresh(fetch)
  useEffect(() => {
    void fetch()
  }, [fetch])
  return (
    <>
      <ScrollView testID="rank-pessoas" refreshControl={refreshControl} contentContainerStyle={styles.content}>
        <PeopleRankingContent ranking={ranking} loading={loading} error={error} onRetry={() => void fetch()} onOpenProfile={onOpenProfile} />
      </ScrollView>
      {ranking && ranking.entries.length > 0 ? <MyRankBar me={ranking.me} /> : null}
    </>
  )
}

/** Aba Servidores: carrega ao abrir a aba. */
function ServersTab() {
  const ranking = useServerRankingStore((s) => s.ranking)
  const loading = useServerRankingStore((s) => s.loading)
  const error = useServerRankingStore((s) => s.error)
  const fetch = useServerRankingStore((s) => s.fetch)
  const [open, setOpen] = useState<ServerRankingEntry | null>(null)
  const refreshControl = usePullToRefresh(fetch)
  useEffect(() => {
    void fetch()
  }, [fetch])
  return (
    <>
      <ScrollView testID="rank-servidores" refreshControl={refreshControl} contentContainerStyle={styles.content}>
        <ServerRankingContent ranking={ranking} loading={loading} error={error} onRetry={() => void fetch()} onOpen={setOpen} />
      </ScrollView>
      <ServerRankingFooter ranking={ranking} />
      {open ? <JoinRequestSheet entry={open} onClose={() => setOpen(null)} /> : null}
    </>
  )
}

interface RankingScreenProps {
  onBack: () => void
  onOpenProfile: (userId: string) => void
  /** Aba ao abrir (o anúncio do rank abre em Servidores). */
  initialTab?: RankingTab
}

/** Rank global (a tela "Rank global" da aba do diamante): abas Pessoas e Servidores. */
export function RankingScreen({ onBack, onOpenProfile, initialTab = 'pessoas' }: RankingScreenProps) {
  const [tab, setTab] = useState<RankingTab>(initialTab)
  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
        <Text accessibilityRole="header" style={styles.title}>
          Rank global
        </Text>
        {tab === 'servidores' ? <OfficialServerButton /> : null}
      </View>
      <RankingTabs tab={tab} onChange={setTab} />
      {tab === 'servidores' ? <ServersTab /> : <PeopleTab onOpenProfile={onOpenProfile} />}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  content: { gap: spacing.lg, padding: spacing.lg }
})
