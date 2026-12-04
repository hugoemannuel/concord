import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import type { ReactionSummary } from '../api/messages'
import { MessageText } from './MessageText'

interface ReactionChipsProps {
  reactions: ReactionSummary[]
  meId: string | undefined
  canReact: boolean
  onToggle: (emoji: string) => void
  onAdd: () => void
}

const countLabel = (n: number): string => `${n} ${n === 1 ? 'reação' : 'reações'}`

/** Reações embaixo da mensagem, como no desktop: a minha em destaque; tocar põe ou tira; o "+" abre os emojis. */
export function ReactionChips({ reactions, meId, canReact, onToggle, onAdd }: ReactionChipsProps) {
  if (reactions.length === 0) return null
  return (
    <View style={styles.row}>
      {reactions.map((r) => {
        const mine = Boolean(meId && r.user_ids.includes(meId))
        // Sem permissão ainda dá para tirar a própria reação.
        const locked = !canReact && !mine
        return (
          <Pressable
            key={r.emoji}
            accessibilityRole="button"
            accessibilityLabel={`${r.emoji}: ${countLabel(r.count)}`}
            accessibilityState={{ selected: mine, disabled: locked }}
            disabled={locked}
            onPress={() => onToggle(r.emoji)}
            style={({ pressed }) => [styles.chip, mine && styles.mine, locked && styles.locked, pressed && styles.pressed]}
          >
            <MessageText content={r.emoji} />
            <Text style={[styles.count, mine && styles.countMine]}>{r.count}</Text>
          </Pressable>
        )
      })}
      {canReact ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Adicionar reação" onPress={onAdd} style={({ pressed }) => [styles.chip, styles.add, pressed && styles.pressed]}>
          <Ionicons name="happy-outline" size={18} color={colors.textMuted} />
          <Text style={styles.plus}>+</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
  chip: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: 'rgba(255,255,255,0.05)'
  },
  mine: { borderColor: colors.brand, backgroundColor: 'rgba(88,101,242,0.15)' },
  locked: { opacity: 0.6 },
  pressed: { backgroundColor: 'rgba(255,255,255,0.1)' },
  count: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '600', fontVariant: ['tabular-nums'] },
  countMine: { color: colors.textBrand },
  add: { paddingHorizontal: spacing.sm, gap: 2 },
  plus: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '700' }
})
