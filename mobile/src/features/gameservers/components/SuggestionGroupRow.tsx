import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing, veil } from '../../../shared/theme/tokens'
import type { GameSuggestionGroup } from '../api/gameSuggestions'
import { suggestionDate } from '../lib/gameSuggestion'
import { barPercent, hiddenSuggesters, peopleLabel, requestsLabel } from '../lib/suggestionGroups'

function Suggesters({ group }: { group: GameSuggestionGroup }) {
  const hidden = hiddenSuggesters(group)
  return (
    <View style={styles.details}>
      {group.spellings.length > 0 ? <Text style={styles.meta}>Também escrito como: {group.spellings.join(', ')}</Text> : null}
      <View accessibilityLabel="Quem pediu" style={styles.people}>
        {group.suggesters.map((p) => (
          <Text key={p.user_id} style={styles.person}>
            <Text style={styles.name}>{p.display_name}</Text> @{p.username}
          </Text>
        ))}
        {hidden > 0 ? <Text style={styles.meta}>e mais {hidden}</Text> : null}
      </View>
    </View>
  )
}

/** Um jogo pedido: quantas pessoas (com a barra) e, ao abrir, quem pediu. */
export function SuggestionGroupRow({ group, max }: { group: GameSuggestionGroup; max: number }) {
  const [open, setOpen] = useState(false)
  const requests = requestsLabel(group)
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${group.game}, ${peopleLabel(group.people)}`} accessibilityState={{ expanded: open }} onPress={() => setOpen((o) => !o)} style={({ pressed }) => [styles.head, pressed && styles.pressed]}>
        <View style={styles.texts}>
          <View style={styles.line}>
            <Text style={styles.game}>{group.game}</Text>
            <Text style={styles.count}>{peopleLabel(group.people)}</Text>
          </View>
          <View style={styles.track}>
            <View testID="suggestion-bar" style={[styles.bar, { width: `${barPercent(group.people, max)}%` }]} />
          </View>
          <Text style={styles.meta}>
            último pedido em {suggestionDate(group.last_at)}
            {requests ? ` · ${requests}` : ''}
          </Text>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.interactiveNormal} />
      </Pressable>
      {open ? <Suggesters group={group} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { borderRadius: radius.md, backgroundColor: colors.bgSurface },
  head: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  pressed: { opacity: 0.7 },
  texts: { flex: 1, minWidth: 0, gap: spacing.xs },
  line: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.md },
  game: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  count: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '600' },
  track: { height: 6, borderRadius: radius.pill, overflow: 'hidden', backgroundColor: veil(0.1) },
  bar: { height: 6, borderRadius: radius.pill, backgroundColor: colors.brand },
  meta: { color: colors.textMuted, fontSize: fontSize.xs },
  details: { gap: spacing.sm, paddingHorizontal: spacing.md, paddingBottom: spacing.md },
  people: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  person: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: veil(0.05), color: colors.textMuted, fontSize: fontSize.xs },
  name: { color: colors.textSecondary }
})
