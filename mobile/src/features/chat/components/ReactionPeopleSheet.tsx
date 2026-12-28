import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { ReactionSummary } from '../api/messages'
import { useReactionPeople } from '../hooks/useReactionPeople'
import type { ReactionPerson } from '../lib/reactionPeople'
import { reactionCountText } from '../lib/reactions'
import { useReactionLabel } from './ReactionEmoji'

function PersonRow({ person, me, boosted, onPress }: { person: ReactionPerson; me: boolean; boosted: boolean; onPress?: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={person.name} disabled={!onPress} onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Avatar name={person.name} uri={person.avatarUrl} size={32} />
      <Text style={styles.name} numberOfLines={1}>
        {person.name}
        {me ? <Text style={styles.you}> (você)</Text> : null}
      </Text>
      {boosted ? (
        <View style={styles.boosted}>
          <Ionicons name="sparkles" size={12} color={colors.textBrand} />
          <Text style={styles.boostedText}>Super</Text>
        </View>
      ) : null}
    </Pressable>
  )
}

interface ReactionPeopleSheetProps {
  reaction: ReactionSummary
  meId: string | undefined
  onOpenProfile?: (userId: string) => void
  onClose: () => void
}

/** Quem reagiu com um emoji (no desktop aparece ao passar o mouse; aqui, ao segurar a reação). */
export function ReactionPeopleSheet({ reaction, meId, onOpenProfile, onClose }: ReactionPeopleSheetProps) {
  const people = useReactionPeople(reaction.user_ids)
  const supers = reaction.super_user_ids ?? []
  const label = useReactionLabel(reaction.emoji)
  const open = (id: string): void => {
    onClose()
    onOpenProfile?.(id)
  }
  return (
    <ModalSheet title={`Quem reagiu com ${label}`} onClose={onClose}>
      <Text style={styles.count}>{reactionCountText(reaction.count, supers.length)}</Text>
      <View>
        {people.map((p) => (
          <PersonRow key={p.id} person={p} me={p.id === meId} boosted={supers.includes(p.id)} onPress={onOpenProfile ? () => open(p.id) : undefined} />
        ))}
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  count: { color: colors.textMuted, fontSize: fontSize.sm },
  row: { minHeight: MIN_TOUCH + 4, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.sm, borderRadius: radius.md },
  pressed: { backgroundColor: colors.bgAccent },
  name: { flex: 1, color: colors.textNormal, fontSize: fontSize.md },
  you: { color: colors.textMuted, fontSize: fontSize.sm },
  boosted: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  boostedText: { color: colors.textBrand, fontSize: fontSize.xs, fontWeight: '600' }
})
