import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import type { RankingTab } from '../lib/serverRanking'

const TABS: { id: RankingTab; label: string }[] = [
  { id: 'pessoas', label: 'Pessoas' },
  { id: 'servidores', label: 'Servidores' }
]

/** Abas Pessoas | Servidores (alvo de toque de 44 dp). */
export function RankingTabs({ tab, onChange }: { tab: RankingTab; onChange: (tab: RankingTab) => void }) {
  return (
    <View accessibilityRole="tablist" style={styles.tabs}>
      {TABS.map((t) => {
        const selected = t.id === tab
        return (
          <Pressable key={t.id} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected }} onPress={() => onChange(t.id)} style={[styles.tab, selected && styles.tabOn]}>
            <Text style={[styles.label, selected && styles.labelOn]}>{t.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: spacing.xs, marginHorizontal: spacing.lg, padding: 4, borderRadius: radius.md, backgroundColor: colors.bgTertiary },
  tab: { flex: 1, minHeight: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  tabOn: { backgroundColor: colors.bgAccent },
  label: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
  labelOn: { color: colors.textStrong }
})
