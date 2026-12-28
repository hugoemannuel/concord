import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import type { ReactionPerson } from '../lib/reactionPeople'

interface PersonRowProps {
  person: ReactionPerson
  /** Sou eu: "(você)" depois do nome. */
  me?: boolean
  onPress?: () => void
  /** No fim da linha (ex.: o selo da super reação). */
  children?: ReactNode
}

/** Uma pessoa numa lista curta (quem reagiu, participantes do tópico): foto e nome; tocar abre o perfil. */
export function PersonRow({ person, me = false, onPress, children }: PersonRowProps) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={person.name} disabled={!onPress} onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Avatar name={person.name} uri={person.avatarUrl} size={32} />
      <Text style={styles.name} numberOfLines={1}>
        {person.name}
        {me ? <Text style={styles.you}> (você)</Text> : null}
      </Text>
      {children}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: { minHeight: MIN_TOUCH + 4, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.sm, borderRadius: radius.md },
  pressed: { backgroundColor: colors.bgAccent },
  name: { flex: 1, color: colors.textNormal, fontSize: fontSize.md },
  you: { color: colors.textMuted, fontSize: fontSize.sm }
})
