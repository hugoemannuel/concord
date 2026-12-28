import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { darkColors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import type { CallUser } from '../lib/callTypes'
import { useAnnouncedLivesStore } from '../store/announcedLivesStore'

const MAX_FACES = 4
const NOBODY: CallUser[] = []
const nameOf = (w: CallUser): string => w.display_name || w.username

/** Quem assiste a uma transmissão: o olho com o número e as primeiras fotos. Ninguém assistindo, não aparece. */
export function ScreenWatchers({ sharerId }: { sharerId: string }) {
  const watchers = useAnnouncedLivesStore((s) => s.watchers[sharerId] ?? NOBODY)
  if (watchers.length === 0) return null
  const faces = watchers.slice(0, MAX_FACES)
  const rest = watchers.length - faces.length
  return (
    <View accessible accessibilityLabel={`Assistindo (${watchers.length}): ${watchers.map(nameOf).join(', ')}`} style={styles.box}>
      <Ionicons name="eye" size={14} color={darkColors.textPositive} />
      <Text style={styles.count}>{watchers.length}</Text>
      {faces.map((w) => (
        <Avatar key={w.id} name={nameOf(w)} uri={w.avatar_url} size={20} />
      ))}
      {rest > 0 ? <Text style={styles.count}>+{rest}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.pill, backgroundColor: 'rgba(0,0,0,0.65)' },
  count: { color: darkColors.textStrong, fontSize: fontSize.xs, fontWeight: '700' }
})
