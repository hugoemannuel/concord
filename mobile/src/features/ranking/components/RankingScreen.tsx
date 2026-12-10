import { useEffect } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { useRankingStore } from '../store/rankingStore'
import { MyRankBar, PeopleRankingContent } from './PeopleRankingList'

interface RankingScreenProps {
  onBack: () => void
  onOpenProfile: (userId: string) => void
}

/** Rank global (a tela "Rank global" da aba do diamante): pódio, classificação e a sua posição. */
export function RankingScreen({ onBack, onOpenProfile }: RankingScreenProps) {
  const ranking = useRankingStore((s) => s.ranking)
  const loading = useRankingStore((s) => s.loading)
  const error = useRankingStore((s) => s.error)
  const fetch = useRankingStore((s) => s.fetch)
  useEffect(() => {
    void fetch()
  }, [fetch])

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
        <Text accessibilityRole="header" style={styles.title}>
          Rank global
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <PeopleRankingContent ranking={ranking} loading={loading} error={error} onRetry={() => void fetch()} onOpenProfile={onOpenProfile} />
      </ScrollView>
      {ranking && ranking.entries.length > 0 ? <MyRankBar me={ranking.me} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  content: { gap: spacing.lg, padding: spacing.lg }
})
