import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../../../shared/theme/tokens'
import { isStale } from '../../../lib/panel/serverHealth'
import { timeLabel } from '../../../lib/panel/timeLabel'

/** A hora da última linha; velha (o coletor parou) vira aviso. */
export function LastCollected({ minute, now }: { minute: string; now: number }) {
  const stale = isStale(minute, now)
  return (
    <Text style={[styles.text, stale && styles.stale]}>
      Última coleta: {timeLabel(minute)}
      {stale ? ' (parada: os números de agora estão velhos)' : ''}
    </Text>
  )
}

const styles = StyleSheet.create({ text: { color: colors.textMuted, fontSize: fontSize.xs }, stale: { color: colors.textWarning } })
