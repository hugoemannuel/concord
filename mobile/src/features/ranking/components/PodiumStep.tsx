import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { legible } from '../../../shared/theme/legible'
import { fontSize, radius, veil } from '../../../shared/theme/tokens'
import { positionLabel } from '../lib/ranking'

interface PodiumStepProps {
  place: 1 | 2 | 3
  height: number
  color: string
  /** A faixa da pessoa ou o banner do servidor, que preenche o degrau; null = degrau liso. */
  plate: ReactNode | null
}

/** Degrau do pódio, com #1, #2 ou #3. Sobre uma faixa, um véu escuro garante a leitura do número. */
export function PodiumStep({ place, height, color, plate }: PodiumStepProps) {
  return (
    <View style={[styles.step, { height }]}>
      {plate}
      {plate ? <View testID="podium-scrim" pointerEvents="none" style={[StyleSheet.absoluteFill, styles.scrim]} /> : null}
      <Text style={[styles.text, { color: plate ? color : legible(color) }]}>{positionLabel(place)}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  step: { alignItems: 'center', justifyContent: 'center', borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md, backgroundColor: veil(0.05), overflow: 'hidden' },
  scrim: { backgroundColor: 'rgba(0,0,0,0.5)' },
  text: { fontSize: fontSize.xl, fontWeight: '900' }
})
