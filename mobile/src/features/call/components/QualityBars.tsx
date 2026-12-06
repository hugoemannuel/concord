import { StyleSheet, View } from 'react-native'
import { colors } from '../../../shared/theme/tokens'
import { qualityBars, type CallQuality } from '../lib/connectionQuality'

const LIT: Record<CallQuality, string> = {
  excellent: colors.textPositive,
  good: colors.textPositive,
  poor: colors.textWarning,
  lost: colors.textDanger,
  unknown: colors.textFaint
}

/** Três barrinhas de sinal (o ConnectionQuality do LiveKit), como no desktop. Só desenho: o texto fica com quem usa. */
export function QualityBars({ quality, size = 12 }: { quality: CallQuality; size?: number }) {
  const lit = qualityBars(quality)
  const unit = size / 12
  return (
    <View testID={`qualidade-${quality}`} style={[styles.row, { height: size, gap: unit }]}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={{ width: 2.5 * unit, height: (3 + i * 3) * unit, borderRadius: unit, backgroundColor: LIT[quality], opacity: i < lit ? 1 : 0.28 }} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'flex-end' } })
