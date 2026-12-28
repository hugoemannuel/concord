import { Ionicons } from '@expo/vector-icons'
import { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { SantaHat } from '../../seasonal/components/SantaHat'
import { levelUpBanner, milestoneFor } from '../lib/levelUpBanner'
import { useLevelBannerStore } from '../store/levelBannerStore'
import { LevelPill } from './LevelBadge'

/**
 * "Você subiu de nível!" no topo, a cada nível (porte do LevelUpBanner do desktop, sem confete nem som):
 * símbolo, título, faixa e selo, e "Nova faixa" quando muda de faixa. Nunca recebe toque e some sozinha.
 * Nos marcos a cena em tela cheia (LevelSceneOverlay) aparece junto, como no desktop.
 */
export function LevelUpBanner() {
  const banner = useLevelBannerStore((s) => s.banner)
  const clear = useLevelBannerStore((s) => s.clear)
  const { top } = useSafeAreaInsets()
  const info = banner ? levelUpBanner(banner.level, banner.previous, banner.name) : null

  useEffect(() => {
    if (!banner || !info) return
    const timer = setTimeout(clear, info.durationMs)
    return () => clearTimeout(timer)
  }, [banner, info?.durationMs, clear]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!banner || !info) return null
  return (
    <Animated.View key={banner.key} entering={FadeInUp.duration(220)} exiting={FadeOutUp.duration(220)} testID="level-up-banner" pointerEvents="none" style={[styles.wrap, { top: top + spacing.sm }]}>
      <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.card, { borderColor: `${info.color}66`, shadowColor: info.color }]}>
        <Ionicons name={info.icon} size={24} color={info.color} />
        <View style={styles.texts}>
          <Text numberOfLines={1} style={styles.headline}>
            {info.headline}
          </Text>
          <Text numberOfLines={1} style={styles.detail}>
            {info.detail}
          </Text>
        </View>
        <View>
          <LevelPill level={banner.level} size="md" />
          {milestoneFor(banner.level, banner.previous) ? null : <SantaHat width={20} style={styles.hat} />}
        </View>
      </View>
      {info.tierReveal ? (
        <Text style={[styles.reveal, { borderColor: `${info.color}88`, backgroundColor: `${info.color}cc` }]}>Nova faixa: {info.tierReveal}!</Text>
      ) : null}
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  // `top` vem da área segura: absoluto ignora o paddingTop do layout e cairia sobre a barra de status.
  wrap: { position: 'absolute', left: spacing.lg, right: spacing.lg, alignItems: 'center', gap: spacing.sm },
  card: {
    maxWidth: 420,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    backgroundColor: colors.bgFloating,
    elevation: 12,
    shadowOpacity: 0.6,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 0 }
  },
  texts: { flexShrink: 1, minWidth: 0 },
  hat: { position: 'absolute', right: -8, top: -12 },
  headline: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  detail: { color: colors.textMuted, fontSize: fontSize.xs },
  reveal: {
    overflow: 'hidden',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    color: colors.textStrong,
    fontSize: fontSize.xs,
    fontWeight: '700',
    letterSpacing: 2,
    textTransform: 'uppercase'
  }
})
