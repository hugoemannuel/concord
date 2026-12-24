import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { Avatar } from '../../../../shared/ui/Avatar'
import type { InstallTarget } from '../../api/bots'

interface TargetListProps {
  targets: InstallTarget[]
  value: string | null
  onChange: (serverId: string) => void
}

/** Escolher o servidor (um só). Onde o bot já está aparece travado. */
export function TargetList({ targets, value, onChange }: TargetListProps) {
  return (
    <View style={styles.section}>
      <Text style={styles.title}>Em qual servidor?</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Em qual servidor?" style={styles.list}>
        {targets.map((t) => {
          const checked = value === t.id
          return (
            <Pressable
              key={t.id}
              accessibilityRole="radio"
              accessibilityLabel={t.installed ? `${t.name}, já está aqui` : t.name}
              accessibilityState={{ checked, disabled: t.installed }}
              disabled={t.installed}
              onPress={() => onChange(t.id)}
              style={({ pressed }) => [styles.row, pressed && styles.pressed, t.installed && styles.off]}
            >
              <Avatar name={t.name} uri={t.icon_url} size={32} square />
              <Text numberOfLines={1} style={styles.name}>
                {t.name}
              </Text>
              {t.installed ? <Text style={styles.here}>Já está aqui</Text> : <Ionicons name={checked ? 'radio-button-on' : 'radio-button-off'} size={20} color={checked ? colors.textBrand : colors.interactiveMuted} />}
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  list: { borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.bgInput },
  row: { minHeight: MIN_TOUCH + 8, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md },
  pressed: { backgroundColor: colors.bgAccent },
  off: { opacity: 0.6 },
  name: { flex: 1, color: colors.textStrong, fontSize: fontSize.md },
  here: { color: colors.textMuted, fontSize: fontSize.xs }
})
