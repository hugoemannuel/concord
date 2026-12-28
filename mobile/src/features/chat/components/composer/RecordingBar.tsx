import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { formatDuration } from '../../lib/attachments'
import type { VoiceDrop } from '../../lib/voiceDrop'

const TEXT: Record<VoiceDrop, string> = {
  send: 'Solte para enviar',
  review: 'Solte para ouvir antes de enviar',
  cancel: 'Solte para cancelar'
}

function Way({ icon, text }: { icon: 'arrow-up' | 'arrow-back'; text: string }) {
  return (
    <View style={styles.way}>
      <Ionicons name={icon} size={12} color={colors.textFaint} />
      <Text style={styles.wayText}>{text}</Text>
    </View>
  )
}

/** Gravando, no lugar do campo: bolinha vermelha, tempo e o que acontece ao soltar. */
export function RecordingBar({ elapsed, drop }: { elapsed: number; drop: VoiceDrop }) {
  const cancel = drop === 'cancel'
  return (
    <View style={[styles.bar, cancel && styles.barCancel]}>
      <View style={styles.dot} />
      <Text style={styles.time}>{formatDuration(elapsed)}</Text>
      <View style={styles.texts}>
        <Text accessibilityLiveRegion="polite" style={[styles.hint, cancel && styles.hintCancel]}>
          {TEXT[drop]}
        </Text>
        {drop === 'send' ? (
          <View style={styles.ways}>
            <Way icon="arrow-up" text="ouvir antes" />
            <Way icon="arrow-back" text="cancelar" />
          </View>
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flex: 1, minWidth: 0, minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.lg, backgroundColor: colors.bgInput },
  barCancel: { backgroundColor: 'rgba(218,62,68,0.15)' },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.red },
  time: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600', fontVariant: ['tabular-nums'] },
  texts: { flex: 1, minWidth: 0 },
  hint: { color: colors.textMuted, fontSize: fontSize.xs },
  hintCancel: { color: colors.textDanger, fontWeight: '600' },
  ways: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md },
  way: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  wayText: { color: colors.textFaint, fontSize: fontSize.xs }
})
