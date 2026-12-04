import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { roleColorCss } from '../../servers/lib/permissions'
import type { MentionSuggestion } from '../lib/mentions'

/** O que cada item mostra: pessoa pelo apelido/nome, @all/@here com a explicação, cargo na cor dele. */
function view(item: MentionSuggestion): { title: string; detail: string; color?: string } {
  if (item.kind === 'everyone') return { title: `@${item.username}`, detail: item.description }
  if (item.kind === 'role') return { title: `@${item.name}`, detail: 'Cargo', color: roleColorCss(item.color) }
  return { title: item.nickname || item.display_name || item.username, detail: item.username }
}

function Leading({ item }: { item: MentionSuggestion }) {
  if (item.kind === 'user') return <Avatar name={item.display_name || item.username} size={28} />
  const icon = item.kind === 'role' ? 'shield-outline' : 'megaphone-outline'
  return (
    <View style={styles.icon}>
      <Ionicons name={icon} size={16} color={colors.textMuted} />
    </View>
  )
}

/** Lista do "@" em cima do campo, como o autocompletar do desktop: tocar escreve a menção. */
export function MentionSuggestions({ items, onPick }: { items: MentionSuggestion[]; onPick: (item: MentionSuggestion) => void }) {
  if (items.length === 0) return null
  return (
    <View accessibilityRole="list" accessibilityLabel="Sugestões de menção" style={styles.box}>
      {items.map((item) => {
        const { title, detail, color } = view(item)
        return (
          <Pressable
            key={`${item.kind}:${item.username}:${item.kind === 'role' ? item.id : ''}`}
            accessibilityRole="button"
            accessibilityLabel={`Mencionar ${title}`}
            onPress={() => onPick(item)}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <Leading item={item} />
            <Text style={[styles.title, color ? { color } : null]} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.detail} numberOfLines={1}>
              {detail}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { marginBottom: spacing.xs, padding: 4, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgFloating },
  row: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm, borderRadius: radius.sm },
  pressed: { backgroundColor: colors.bgAccent },
  icon: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgAccent },
  title: { flexShrink: 1, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  detail: { flex: 1, color: colors.textFaint, fontSize: fontSize.xs, textAlign: 'right' }
})
