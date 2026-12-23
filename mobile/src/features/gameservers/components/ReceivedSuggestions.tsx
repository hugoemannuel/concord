import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import type { GameSuggestionGroup } from '../api/gameSuggestions'
import { groupLine, suggestersLine } from '../lib/suggestionGroups'

/** Sugestões que chegaram, para o time tech: cada jogo uma vez, do mais pedido ao menos. */
export function ReceivedSuggestions({ groups }: { groups: GameSuggestionGroup[] }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.title}>
        Sugestões recebidas
      </Text>
      {groups.length === 0 ? <Text style={styles.empty}>Nenhuma sugestão ainda.</Text> : null}
      {groups.map((g) => (
        <View key={g.game} style={styles.row}>
          <Text style={styles.game}>{g.game}</Text>
          <Text style={styles.meta}>{groupLine(g)}</Text>
          {g.spellings.length > 0 ? <Text style={styles.meta}>{`Também escrito como: ${g.spellings.join(', ')}`}</Text> : null}
          <Text style={styles.meta}>{`Quem pediu: ${suggestersLine(g)}`}</Text>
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
