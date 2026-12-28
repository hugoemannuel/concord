import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize } from '../../../shared/theme/tokens'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { ReactionSummary } from '../api/messages'
import { useReactionPeople } from '../hooks/useReactionPeople'
import { reactionCountText } from '../lib/reactions'
import { PersonRow } from './PersonRow'
import { useReactionLabel } from './ReactionEmoji'

function SuperMark() {
  return (
    <View style={styles.boosted}>
      <Ionicons name="sparkles" size={12} color={colors.textBrand} />
      <Text style={styles.boostedText}>Super</Text>
    </View>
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
          <PersonRow key={p.id} person={p} me={p.id === meId} onPress={onOpenProfile ? () => open(p.id) : undefined}>
            {supers.includes(p.id) ? <SuperMark /> : null}
          </PersonRow>
        ))}
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  count: { color: colors.textMuted, fontSize: fontSize.sm },
  boosted: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  boostedText: { color: colors.textBrand, fontSize: fontSize.xs, fontWeight: '600' }
})
