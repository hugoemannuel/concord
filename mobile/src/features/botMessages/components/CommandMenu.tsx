import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { MaestroAvatar } from '../../music/components/MaestroAvatar'
import { MAESTRO_GROUP, startsGroup, type MenuCommand } from '../lib/commandMenu'

function GroupTitle({ command }: { command: MenuCommand }) {
  const { group } = command
  return (
    <View style={styles.group}>
      {group.id === MAESTRO_GROUP.id ? <MaestroAvatar size={20} /> : <Avatar name={group.name} uri={group.avatarUrl} size={20} />}
      <Text numberOfLines={1} style={styles.groupName}>
        {group.name}
      </Text>
    </View>
  )
}

/** Comandos ao digitar "/", agrupados por bot com a foto dele; tocar escolhe. */
export function CommandMenu({ items, onPick }: { items: MenuCommand[]; onPick: (command: MenuCommand) => void }) {
  if (items.length === 0) return null
  return (
    <ScrollView accessibilityLabel="Comandos" keyboardShouldPersistTaps="handled" style={styles.box}>
      {items.map((c, i) => (
        <View key={c.key}>
          {startsGroup(items, i) ? <GroupTitle command={c} /> : null}
          {/* O nome do bot no rótulo: dois bots podem ter o mesmo comando. */}
          <Pressable accessibilityRole="button" accessibilityLabel={`${c.group.name}: ${c.usage}`} onPress={() => onPick(c)} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
            <Text numberOfLines={1} style={styles.usage}>
              {c.usage}
            </Text>
            <Text numberOfLines={1} style={styles.description}>
              {c.description || c.aliases.join(' · ')}
            </Text>
          </Pressable>
        </View>
      ))}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  // Encolhe se o teclado deixar pouco espaço: a lista rola por dentro.
  box: { maxHeight: 264, flexGrow: 0, flexShrink: 1, marginBottom: spacing.xs, padding: 4, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgFloating },
  group: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm, paddingTop: spacing.sm, paddingBottom: spacing.xs },
  groupName: { flexShrink: 1, color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '600' },
  row: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.sm },
  pressed: { backgroundColor: colors.bgAccent },
  usage: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  description: { color: colors.textMuted, fontSize: fontSize.xs }
})
