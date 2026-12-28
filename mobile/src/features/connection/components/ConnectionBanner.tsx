import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { realtime } from '../../../shared/api/realtime'
import { connectionBanner, nextBannerChange, type ConnectionBanner as Banner } from '../../../shared/lib/wsStatus'
import { useConnectionStore } from '../../../shared/store/connectionStore'
import { useNetworkStore } from '../../../shared/store/networkStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { bannerText } from '../lib/bannerText'

const ACCENT: Record<Banner['kind'], string> = {
  offline: colors.textDanger,
  lost: colors.textDanger,
  restarting: colors.textBrand,
  reconnected: colors.textPositive
}

/** Só redesenha quando o aviso muda: os prazos (tolerância da queda, "Reconectado") têm hora marcada. */
function useBanner(): Banner | null {
  const ws = useConnectionStore((s) => s.ws)
  const online = useNetworkStore((s) => s.online)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const current = Date.now()
    // Evento novo com a hora velha: acerta logo; senão, na próxima virada.
    const at = current - now > 100 ? current : nextBannerChange(ws, online, current)
    if (at === null) return
    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, at - current) + 20)
    return () => clearTimeout(timer)
  }, [ws, online, now])

  return connectionBanner(ws, online, now)
}

/**
 * Faixa no topo quando a conexão com o servidor cai, o servidor está reiniciando ou o aparelho está sem internet.
 * Some sozinha quando volta.
 */
export function ConnectionBanner() {
  const banner = useBanner()
  if (!banner) return null
  const accent = ACCENT[banner.kind]
  return (
    <View style={[styles.banner, { borderBottomColor: accent }]}>
      <View style={[styles.dot, { backgroundColor: accent }]} />
      <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.text}>
        {bannerText(banner)}
      </Text>
      {banner.kind === 'lost' ? (
        <Pressable accessibilityRole="button" onPress={() => realtime.retryNow()} style={({ pressed }) => [styles.retry, pressed && styles.pressed]}>
          <Text style={[styles.retryText, { color: accent }]}>Tentar agora</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
    paddingVertical: spacing.xs,
    borderBottomWidth: 1,
    backgroundColor: colors.bgSurface
  },
  dot: { width: 8, height: 8, borderRadius: radius.pill },
  text: { flex: 1, minWidth: 0, paddingVertical: spacing.xs, paddingRight: spacing.sm, color: colors.textNormal, fontSize: fontSize.sm },
  retry: { minHeight: MIN_TOUCH, paddingHorizontal: spacing.md, justifyContent: 'center', borderRadius: radius.md },
  retryText: { fontSize: fontSize.sm, fontWeight: '700' },
  pressed: { backgroundColor: colors.bgAccent }
})
