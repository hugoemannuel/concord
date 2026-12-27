import { StyleSheet, Text } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { formatXp } from '../lib/ranking'

/** O XP à direita da linha. O degradê da faixa não chega até ele: sobre uma imagem, ganha fundo próprio. */
export function RowXp({ xp, onPlate }: { xp: number; onPlate: boolean }) {
  return <Text style={[styles.xp, onPlate && styles.onPlate]}>{formatXp(xp)}</Text>
}

const styles = StyleSheet.create({
  xp: { color: colors.textMuted, fontSize: fontSize.xs },
  onPlate: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs / 2, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.bgPrimary, color: colors.textNormal }
})
