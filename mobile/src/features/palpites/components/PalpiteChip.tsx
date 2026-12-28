import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useScreenShareStore } from '../../call/store/screenShareStore'
import { colors, darkColors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { cancelAsksMe } from '../lib/cancelamento'
import { currentFor, isActive } from '../lib/palpites'
import { usePalpitesStore } from '../store/palpitesStore'

/** Embaixo do "Ao vivo" do quadro: em destaque com palpite aberto ou travado; um ponto quando pedem para cancelar. */
export function PalpiteChip({ userId }: { userId: string }) {
  const callId = useCallSessionStore((s) => s.callId)
  const live = useScreenShareStore((s) => s.sharers.includes(userId))
  const enabled = usePalpitesStore((s) => s.enabled)
  const palpite = usePalpitesStore((s) => (callId ? currentFor(s.byCall[callId] ?? [], userId) : null))
  if (!enabled || !callId || !live) return null
  const active = Boolean(palpite && isActive(palpite))
  const asked = Boolean(palpite && cancelAsksMe(palpite))
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={asked ? 'Palpite. Pediram para cancelar o palpite' : 'Palpite'}
      onPress={() => usePalpitesStore.getState().showPanel(callId, userId)}
      style={({ pressed }) => [styles.chip, active && styles.active, pressed && styles.pressed]}
    >
      <Ionicons name="stats-chart" size={14} color={darkColors.white} />
      <Text style={styles.text}>Palpite</Text>
      {asked ? <View style={styles.dot} /> : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  chip: { position: 'absolute', right: spacing.sm, top: spacing.sm + MIN_TOUCH + spacing.xs, minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, borderRadius: radius.md, backgroundColor: 'rgba(0,0,0,0.75)', paddingHorizontal: spacing.md },
  active: { backgroundColor: colors.brand },
  pressed: { opacity: 0.85 },
  text: { color: darkColors.white, fontSize: fontSize.xs, fontWeight: '700' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.yellow }
})
