import { StyleSheet, Text, View } from 'react-native'
import { useNetworkStore } from '../store/networkStore'
import { colors, darkColors, fontSize, spacing } from '../theme/tokens'

/** Faixa no topo quando o sistema está sem rede. */
export function OfflineBanner() {
  const online = useNetworkStore((s) => s.online)
  if (online) return null
  return (
    <View accessibilityRole="alert" style={styles.banner}>
      <Text style={styles.text}>Sem conexão</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  banner: { backgroundColor: colors.yellow, paddingVertical: spacing.xs, alignItems: 'center' },
  // Sempre escuro: o amarelo não muda com o tema, e no claro o fundo do app sumia em cima dele.
  text: { color: darkColors.bgApp, fontSize: fontSize.sm, fontWeight: '700' }
})
