import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing, veil } from '../../../shared/theme/tokens'
import type { Palpite, PalpiteOption } from '../api/palpites'
import { shares, shownTotals } from '../lib/excedente'
import { optionLabel, totalsText } from '../lib/palpites'
import { MY_SIDE, projectedNote } from '../lib/resumo'
import { parte } from './partes'

const OPTIONS: PalpiteOption[] = ['a', 'b']

interface Props {
  palpite: Palpite
  selected: PalpiteOption | null
  /** Pode escolher agora (aberto, conta que pode palpitar). */
  canPick: boolean
  onPick: (option: PalpiteOption) => void
}

interface CardProps extends Props {
  option: PalpiteOption
}

/** Uma opção: o nome, a parte do bolo numa barra, o total, quantas pessoas e o lado da pessoa. */
function OptionButton({ palpite, option, selected, canPick, onPick }: CardProps) {
  const mine = palpite.my?.option
  const winner = palpite.winner === option
  const shown = shownTotals(palpite)
  const share = shares(shown)[option]
  const [total, count] = option === 'a' ? [palpite.total_a, palpite.count_a] : [palpite.total_b, palpite.count_b]
  const note = palpite.status === 'open' ? projectedNote(total, shown[option]) : null
  const label = optionLabel(palpite, option)
  // Quem já palpitou só pode aumentar no mesmo lado.
  const disabled = !canPick || (mine !== undefined && mine !== option)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[label, mine === option ? MY_SIDE : '', `${share}%`, totalsText(total, count), note ?? ''].filter(Boolean).join(', ')}
      accessibilityState={{ disabled, selected: selected === option }}
      disabled={disabled}
      onPress={() => onPick(option)}
      style={({ pressed }) => [styles.card, selected === option && styles.selected, winner && styles.winner, pressed && parte.pressed]}
    >
      <View style={styles.line}>
        {winner ? <Ionicons name="checkmark" size={16} color={colors.textPositive} /> : null}
        <Text style={styles.label}>{label}</Text>
        {mine === option ? <Text style={styles.mine}>{MY_SIDE}</Text> : null}
        <Text style={styles.share}>{share}%</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.bar, winner && styles.barWinner, { width: `${share}%` }]} />
      </View>
      <View style={styles.foot}>
        <Text style={parte.small}>{totalsText(total, count)}</Text>
        {note ? <Text style={parte.small}>{note}</Text> : null}
      </View>
    </Pressable>
  )
}

/** As duas opções, empilhadas. */
export function PalpiteOptions(props: Props) {
  return (
    <View accessibilityLabel="Opções" style={styles.list}>
      {OPTIONS.map((o) => (
        <OptionButton key={o} {...props} option={o} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  card: { minHeight: 56, gap: 6, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgSurface, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  selected: { borderColor: colors.brand, backgroundColor: colors.bgAccent },
  winner: { borderColor: colors.green },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { flex: 1, color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  mine: { color: colors.textBrand, fontSize: fontSize.xs, fontWeight: '700' },
  share: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700', fontVariant: ['tabular-nums'] },
  track: { height: 6, borderRadius: radius.pill, backgroundColor: veil(0.1), overflow: 'hidden' },
  bar: { height: 6, borderRadius: radius.pill, backgroundColor: colors.brand },
  barWinner: { backgroundColor: colors.green },
  foot: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing.xs }
})
