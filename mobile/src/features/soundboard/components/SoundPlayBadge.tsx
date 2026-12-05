import { StyleSheet, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { useSoundboardStore } from '../store/soundboardStore'
import { SoundEmoji } from './SoundEmoji'

/** Selo no quadro de quem está tocando um som da mesa (some quando o som acaba). */
export function SoundPlayBadge({ userId }: { userId: string }) {
  const play = useSoundboardStore((s) => s.plays[userId])
  if (!play) return null
  return (
    <View accessible accessibilityLabel={`Tocando ${play.name}`} style={styles.badge}>
      <SoundEmoji emoji={play.emoji} size={fontSize.md} />
    </View>
  )
}

const styles = StyleSheet.create({
  badge: { position: 'absolute', left: spacing.sm, top: spacing.sm, paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: 'rgba(0,0,0,0.6)', borderWidth: 1, borderColor: colors.brand }
})
