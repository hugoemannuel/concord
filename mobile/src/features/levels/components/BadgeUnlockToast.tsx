import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { onWsEvent } from '../../../shared/api/ws'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { SwipeAway } from '../../../shared/ui/SwipeAway'
import { useAuthStore } from '../../auth/store/authStore'
import type { BadgeUnlockEvent } from '../api/badges'
import { rarityMeta, unlockCount } from '../lib/badges'
import { useBadgeStore } from '../store/badgeStore'
import { useLevelBannerStore } from '../store/levelBannerStore'
import { BadgeIcon } from './BadgeIcon'

/** Quanto o aviso de badge novo fica na tela. */
const UNLOCK_TOAST_MS = 5000
/** Espaço da faixa de nível: com ela na tela, o aviso aparece logo abaixo. */
const LEVEL_BANNER_SPACE = 80

/** O último badge:unlock (só vem para a própria pessoa), por 5 segundos; relê as badges guardadas. */
function useUnlocks(): [BadgeUnlockEvent['unlocks'] | null, () => void] {
  const [unlocks, setUnlocks] = useState<BadgeUnlockEvent['unlocks'] | null>(null)
  useEffect(
    () =>
      onWsEvent((event) => {
        const payload = event.payload as BadgeUnlockEvent | null
        if (event.type !== 'badge:unlock' || !payload?.unlocks?.length) return
        void useBadgeStore.getState().ensureBadges(payload.user_id, true)
        setUnlocks(payload.unlocks)
      }),
    []
  )
  useEffect(() => {
    if (!unlocks) return
    const timer = setTimeout(() => setUnlocks(null), UNLOCK_TOAST_MS)
    return () => clearTimeout(timer)
  }, [unlocks])
  return [unlocks, () => setUnlocks(null)]
}

/** Aviso discreto no topo quando VOCÊ alcança um badge novo (porte do desktop). Tocar abre os seus badges nele; arrastar para fora fecha. */
export function BadgeUnlockToast() {
  const [unlocks, dismiss] = useUnlocks()
  const me = useAuthStore((s) => s.user)
  const levelBanner = useLevelBannerStore((s) => s.banner !== null)
  const { top } = useSafeAreaInsets()
  if (!unlocks || !me) return null
  const [first] = unlocks
  const { color } = rarityMeta(first.rarity)
  // Badges, não tiers (voz 1 a 4 de uma vez é um só).
  const count = unlockCount(unlocks)
  const open = (): void => {
    dismiss()
    useBadgeStore.getState().openModal({ userId: me.id, name: me.display_name || me.username, category: first.category })
  }
  return (
    <Animated.View entering={FadeInUp.duration(220)} exiting={FadeOutUp.duration(220)} pointerEvents="box-none" style={[styles.wrap, { top: top + spacing.sm + (levelBanner ? LEVEL_BANNER_SPACE : 0) }]}>
      <SwipeAway edge="up" onAway={dismiss} testID="badge-arrastar">
        <Pressable accessibilityRole="button" accessibilityLiveRegion="polite" onPress={open} style={[styles.card, { borderColor: `${color}55`, shadowColor: color }]}>
          <BadgeIcon category={first.category} tier={first.tier} rarity={first.rarity} size={36} />
          <View style={styles.texts}>
            <Text style={styles.title}>{count > 1 ? `${count} badges novos!` : 'Badge novo!'}</Text>
            <Text numberOfLines={1} style={styles.detail}>
              <Text style={{ color }}>{first.tier_name}</Text>
              <Text>{` · ${first.name}${count > 1 ? ` e mais ${count - 1}` : ''}`}</Text>
            </Text>
          </View>
        </Pressable>
      </SwipeAway>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: spacing.lg, right: spacing.lg, alignItems: 'center' },
  card: {
    maxWidth: 420,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    backgroundColor: colors.bgFloating,
    elevation: 12
  },
  texts: { flexShrink: 1, minWidth: 0 },
  title: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  detail: { color: colors.textMuted, fontSize: fontSize.xs }
})
