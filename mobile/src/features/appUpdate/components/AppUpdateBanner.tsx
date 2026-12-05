import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { useAppUpdateStore } from '../store/appUpdateStore'

/** Faixa no topo enquanto o APK novo baixa (mesmo lugar e jeito do "Sem conexão"). */
export function AppUpdateBanner() {
  const downloading = useAppUpdateStore((s) => s.status === 'downloading')
  if (!downloading) return null
  return (
    <View accessibilityRole="progressbar" accessibilityLiveRegion="polite" style={styles.banner}>
      <ActivityIndicator size="small" color={colors.textNormal} />
      <Text style={styles.text}>Baixando a versão nova do app…</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.bgSecondary,
    paddingVertical: spacing.xs
  },
  text: { color: colors.textNormal, fontSize: fontSize.sm, fontWeight: '700' }
})
