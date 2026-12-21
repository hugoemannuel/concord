import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { ReactionEmoji } from '../../chat/components/ReactionEmoji'
import type { ForumTag } from '../api/forum'

function TagContent({ tag, selected }: { tag: ForumTag; selected?: boolean }) {
  return (
    <>
      {tag.emoji ? <ReactionEmoji emoji={tag.emoji} /> : null}
      <Text style={[styles.text, selected && styles.textOn]}>{tag.name}</Text>
    </>
  )
}

/** Etiqueta num post da lista (só mostra). */
export function TagBadge({ tag }: { tag: ForumTag }) {
  return (
    <View style={styles.badge}>
      <TagContent tag={tag} />
    </View>
  )
}

/** Etiqueta que se escolhe: no filtro da lista (uma só) e no post novo (várias). */
export function TagChip({ tag, selected, role, onPress }: { tag: ForumTag; selected: boolean; role: 'radio' | 'checkbox'; onPress: () => void }) {
  return (
    <Pressable accessibilityRole={role} accessibilityLabel={`Etiqueta ${tag.name}`} accessibilityState={{ checked: selected }} onPress={onPress} style={({ pressed }) => [styles.chip, selected && styles.chipOn, pressed && styles.pressed]}>
      <TagContent tag={tag} selected={selected} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.bgAccent },
  chip: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderNormal },
  chipOn: { borderColor: colors.brand, backgroundColor: 'rgba(88,101,242,0.2)' },
  pressed: { opacity: 0.75 },
  text: { color: colors.textSecondary, fontSize: fontSize.xs, fontWeight: '600' },
  textOn: { color: colors.textStrong }
})
