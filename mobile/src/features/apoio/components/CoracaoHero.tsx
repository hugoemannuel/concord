import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, darkColors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { BadgeIcon } from '../../levels/components/BadgeIcon'
import { daysLeft } from '../lib/apoio'

/** "Fecha em N dias", no canto da faixa do topo. */
export function ClosesIn({ endsAt }: { endsAt: string }) {
  const days = daysLeft(endsAt, new Date())
  return (
    <View style={styles.closes}>
      <Text style={styles.closesText}>{days <= 1 ? 'Fecha hoje' : `Fecha em ${days} dias`}</Text>
    </View>
  )
}

/** Faixa do topo (anúncio e janela de apoio): o pódio do Coração da Salinha, com as medalhas, e o selo dourado. */
export function CoracaoHero({ label, corner }: { label: string; corner?: ReactNode }) {
  return (
    <View style={styles.hero}>
      {corner ? <View style={styles.corner}>{corner}</View> : null}
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.podium}>
        <View style={styles.side}>
          <BadgeIcon category="coracao" tier={1} size={64} value={2} />
        </View>
        <BadgeIcon category="coracao" tier={1} size={96} rarity="mitico" value={1} />
        <View style={styles.side}>
          <BadgeIcon category="coracao" tier={1} size={64} value={3} />
        </View>
      </View>
      <View style={styles.label}>
        <Text style={styles.labelText}>{label}</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  corner: { alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  podium: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 14 },
  side: { opacity: 0.9 },
  label: { borderRadius: radius.lg, backgroundColor: colors.yellow, paddingHorizontal: 10, paddingVertical: 2 },
  labelText: { color: darkColors.bgTertiary, fontSize: fontSize.xs, fontWeight: '700', letterSpacing: 0.5, textAlign: 'center', textTransform: 'uppercase' },
  closes: { borderRadius: radius.lg, backgroundColor: 'rgba(240,178,50,0.15)', paddingHorizontal: spacing.sm, paddingVertical: 2 },
  closesText: { color: colors.textWarning, fontSize: fontSize.xs, fontWeight: '600' }
})
