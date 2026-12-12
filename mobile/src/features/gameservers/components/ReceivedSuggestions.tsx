import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import type { GameSuggestion } from '../api/gameSuggestions'
import { suggestionWhen } from '../lib/gameSuggestion'

/** Sugestões que chegaram, para o time tech: jogo, quem sugeriu e quando. */
export function ReceivedSuggestions({ suggestions }: { suggestions: GameSuggestion[] }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.title}>
        Sugestões recebidas
      </Text>
      {suggestions.length === 0 ? <Text style={styles.empty}>Nenhuma sugestão ainda.</Text> : null}
      {suggestions.map((s) => (
        <View key={s.id} style={styles.row}>
          <Text style={styles.game}>{s.game}</Text>
          <Text style={styles.meta}>{`${s.display_name || s.username} · ${suggestionWhen(s.created_at)}`}</Text>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  empty: { color: colors.textMuted, fontSize: fontSize.sm },
  row: { gap: 2, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgSurface },
  game: { color: colors.textNormal, fontSize: fontSize.sm, fontWeight: '600' },
  meta: { color: colors.textMuted, fontSize: fontSize.xs }
})
