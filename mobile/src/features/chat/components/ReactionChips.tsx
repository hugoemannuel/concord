import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing, veil } from '../../../shared/theme/tokens'
import type { ReactionSummary } from '../api/messages'
import { useBurstOrigin } from '../hooks/useBurstOrigin'
import { reactionCountText } from '../lib/reactions'
import { ReactionEmoji, useReactionLabel } from './ReactionEmoji'
import { ReactionPeopleSheet } from './ReactionPeopleSheet'

/** O chip tem 32 dp de altura: a folga leva o toque a 44. */
const HIT_SLOP = { top: 6, bottom: 6 } as const

interface ReactionChipsProps {
  /** De qual mensagem são: a animação da super reação nasce do chip dela. */
  messageId?: string
  reactions: ReactionSummary[]
  meId: string | undefined
  canReact: boolean
  onToggle: (emoji: string) => void
  onAdd: () => void
  onOpenProfile?: (userId: string) => void
}

/** Reações embaixo da mensagem, como no desktop: a minha em destaque; tocar põe ou tira; segurar mostra quem reagiu; o "+" abre os emojis. */
export function ReactionChips({ messageId, reactions, meId, canReact, onToggle, onAdd, onOpenProfile }: ReactionChipsProps) {
  const [shown, setShown] = useState<string | null>(null)
  const shownReaction = reactions.find((r) => r.emoji === shown)
  if (reactions.length === 0) return null
  return (
    <View style={styles.row}>
      {reactions.map((r) => (
        <Chip key={r.emoji} messageId={messageId} reaction={r} mine={Boolean(meId && r.user_ids.includes(meId))} canReact={canReact} onToggle={onToggle} onShowPeople={setShown} />
      ))}
      {canReact ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Adicionar reação" hitSlop={HIT_SLOP} onPress={onAdd} style={({ pressed }) => [styles.chip, styles.add, pressed && styles.pressed]}>
          <Ionicons name="happy-outline" size={18} color={colors.textMuted} />
          <Text style={styles.plus}>+</Text>
        </Pressable>
      ) : null}
      {shownReaction ? <ReactionPeopleSheet reaction={shownReaction} meId={meId} onOpenProfile={onOpenProfile} onClose={() => setShown(null)} /> : null}
    </View>
  )
}

interface ChipProps {
  messageId?: string
  reaction: ReactionSummary
  mine: boolean
  canReact: boolean
  onToggle: (emoji: string) => void
  onShowPeople: (emoji: string) => void
}

function Chip({ messageId, reaction, mine, canReact, onToggle, onShowPeople }: ChipProps) {
  const label = useReactionLabel(reaction.emoji)
  const ref = useBurstOrigin(messageId, reaction.emoji)
  const supers = reaction.super_user_ids?.length ?? 0
  // Sem permissão ainda dá para tirar a própria reação.
  const locked = !canReact && !mine
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${reactionCountText(reaction.count, supers)}`}
      accessibilityState={{ selected: mine, disabled: locked }}
      accessibilityHint="Segure para ver quem reagiu"
      hitSlop={HIT_SLOP}
      delayLongPress={300}
      onPress={locked ? undefined : () => onToggle(reaction.emoji)}
      onLongPress={() => onShowPeople(reaction.emoji)}
      style={({ pressed }) => [styles.chip, supers > 0 && styles.boosted, mine && styles.mine, locked && styles.locked, pressed && styles.pressed]}
    >
      <ReactionEmoji emoji={reaction.emoji} />
      <Text style={[styles.count, mine && styles.countMine]}>{reaction.count}</Text>
    </Pressable>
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
    backgroundColor: veil(0.05)
  },
  mine: { borderColor: colors.brand, backgroundColor: 'rgba(88,101,242,0.15)' },
  // Super reação: só luz (no desktop, superReaction.css); a borda e o fundo da minha continuam por cima.
  boosted: { boxShadow: '0 0 8px rgba(148,168,255,0.6)' },
  locked: { opacity: 0.6 },
  pressed: { backgroundColor: veil(0.1) },
  count: { color: colors.textSecondary, fontSize: fontSize.sm, fontWeight: '600', fontVariant: ['tabular-nums'] },
  countMine: { color: colors.textBrand },
  add: { paddingHorizontal: spacing.sm, gap: 2 },
  plus: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '700' }
})
