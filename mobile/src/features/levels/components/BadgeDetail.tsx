import { Ionicons } from '@expo/vector-icons'
import { Canvas, Circle, LinearGradient, RadialGradient, RoundedRect, vec } from '@shopify/react-native-skia'
import { useState } from 'react'
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native'
import { legible } from '../../../shared/theme/legible'
import { colors, fontSize, radius, spacing, veil } from '../../../shared/theme/tokens'
import type { Badge, BadgeStreak as Streak } from '../api/badges'
import { formatThreshold, formatUnlockDate, progressPercent, publicStatText, rarityMeta, remainingText, statText } from '../lib/badges'
import { BadgeIcon } from './BadgeIcon'
import { BadgeStreak } from './BadgeStreak'
import { CoracaoWinnersLink } from './CoracaoWinnersLink'

// O detalhe do badge como no desktop (BadgesModal): arte grande com brilho, tier em destaque,
// estatística, o selo da raridade e o quadro com a descrição e a escada dos tiers.

const HERO = 168
const GLOW = 220
/** As cores do holográfico do mítico (main.css, .mythic-*). */
const MYTHIC = ['#7dd3fc', '#c4b5fd', '#f9a8d4', '#fde68a', '#86efac']

function Glow({ color, mythic }: { color: string; mythic: boolean }) {
  const c = GLOW / 2
  const ring = mythic ? [`${MYTHIC[2]}66`, `${MYTHIC[0]}33`, 'transparent'] : [`${color}55`, `${color}22`, 'transparent']
  return (
    <Canvas style={styles.glow} pointerEvents="none">
      <Circle cx={c} cy={c} r={c}>
        <RadialGradient c={vec(c, c)} r={c} colors={ring} />
      </Circle>
    </Canvas>
  )
}

function RarityChip({ badge }: { badge: Badge }) {
  const meta = rarityMeta(badge.rarity)
  const mythic = badge.rarity === 'mitico'
  const [size, setSize] = useState({ w: 0, h: 0 })
  const onLayout = ({ nativeEvent: { layout } }: LayoutChangeEvent): void => setSize({ w: layout.width, h: layout.height })
  return (
    <View onLayout={onLayout} style={[styles.chip, !mythic && { backgroundColor: meta.bg, borderColor: `${meta.color}55` }]}>
      {mythic && size.w > 0 ? (
        <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
          <RoundedRect x={0} y={0} width={size.w} height={size.h} r={size.h / 2}>
            <LinearGradient start={vec(0, 0)} end={vec(size.w, 0)} colors={MYTHIC} />
          </RoundedRect>
        </Canvas>
      ) : null}
      <Ionicons name={mythic ? 'sparkles' : 'chevron-up'} size={12} color={mythic ? '#1e1b4b' : meta.color} />
      <Text style={[styles.chipText, { color: mythic ? '#1e1b4b' : legible(meta.color) }]}>{meta.label.toUpperCase()}</Text>
    </View>
  )
}

function TierLadder({ badge }: { badge: Badge }) {
  return (
    <View style={styles.ladder}>
      {badge.tiers.map((t) => {
        const done = Boolean(t.unlocked_at) || t.tier <= badge.tier
        return (
          <View key={t.tier} style={styles.rung}>
            <BadgeIcon category={badge.category} tier={t.tier} rarity={t.rarity} size={44} locked={!done} />
            <Text style={[styles.rungName, !done && styles.faint]} numberOfLines={1}>
              {t.name}
            </Text>
            <View style={styles.rungLimit}>
              {done ? null : <Ionicons name="lock-closed" size={10} color={colors.textFaint} />}
              <Text style={[styles.rungThreshold, !done && styles.faint]}>{formatThreshold(badge.unit, t.threshold, badge.category)}</Text>
            </View>
          </View>
        )
      })}
    </View>
  )
}

function Progress({ badge, color }: { badge: Badge; color: string }) {
  if (badge.progress === undefined) return null
  const percent = progressPercent(badge)
  return (
    <View style={styles.progress}>
      <View accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: percent }} style={styles.bar}>
        <View style={[styles.barFill, { width: `${percent}%`, backgroundColor: color }]} />
      </View>
      <Text style={styles.remaining}>{remainingText(badge)}</Text>
    </View>
  )
}

/** O badge escolhido: arte, tier, "Desbloqueado em", raridade, descrição e os tiers (com o progresso, no meu). */
export function BadgeDetail({ badge, self, ownerName, streak }: { badge: Badge; self: boolean; ownerName: string; streak?: Streak }) {
  const meta = rarityMeta(badge.rarity)
  const mythic = badge.rarity === 'mitico'
  const title = badge.tier_name ?? badge.name
  const unlocked = formatUnlockDate(badge.unlocked_at)
  return (
    <View style={styles.detail}>
      <View style={styles.hero}>
        <Glow color={meta.color} mythic={mythic} />
        <BadgeIcon category={badge.category} tier={badge.tier} rarity={badge.rarity} size={HERO} value={badge.value} />
      </View>
      {title !== badge.name ? <Text style={styles.name}>{badge.name}</Text> : null}
      <Text accessibilityRole="header" style={[styles.title, { color: mythic ? legible(MYTHIC[2]) : colors.textStrong }]}>
        {title.toUpperCase()}
      </Text>
      <View style={styles.meta}>
        <Text style={styles.metaText}>{self ? statText(badge) : publicStatText(badge)}</Text>
        {unlocked ? <Text style={styles.metaText}>· Desbloqueado em {unlocked}</Text> : null}
        <Text style={styles.metaText}>·</Text>
        <RarityChip badge={badge} />
      </View>
      <View style={styles.box}>
        {badge.category === 'sequencia' ? <BadgeStreak streak={streak} self={self} /> : null}
        {self ? <Progress badge={badge} color={meta.color} /> : null}
        <Text style={styles.description}>{badge.description}</Text>
        <CoracaoWinnersLink category={badge.category} />
        <View style={styles.divider} />
        <Text style={styles.boxTitle}>{self ? 'Tiers' : `Progresso de ${ownerName}`}</Text>
        <TierLadder badge={badge} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  detail: { alignItems: 'center' },
  hero: { width: GLOW, height: GLOW * 0.86, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', width: GLOW, height: GLOW },
  name: { marginTop: spacing.sm, color: colors.textSecondary, fontSize: fontSize.sm },
  title: { marginTop: spacing.xs, fontSize: 28, fontWeight: '800', letterSpacing: 1, textAlign: 'center' },
  meta: { marginTop: spacing.sm, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 6 },
  metaText: { color: colors.textMuted, fontSize: fontSize.xs },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.pill, borderWidth: 1, borderColor: 'transparent', overflow: 'hidden' },
  chipText: { fontSize: fontSize.xs, fontWeight: '800', letterSpacing: 0.5 },
  box: { alignSelf: 'stretch', marginTop: spacing.lg, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.bgInput },
  description: { color: colors.textNormal, fontSize: fontSize.sm, lineHeight: 20 },
  divider: { height: 1, marginVertical: spacing.lg, backgroundColor: veil(0.1) },
  boxTitle: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  progress: { gap: spacing.xs, marginBottom: spacing.md },
  bar: { height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: veil(0.1) },
  barFill: { height: '100%' },
  remaining: { color: colors.textMuted, fontSize: fontSize.xs },
  ladder: { marginTop: spacing.md, flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.lg },
  rung: { width: '25%', alignItems: 'center', gap: 2, paddingHorizontal: 2 },
  rungName: { color: colors.textStrong, fontSize: fontSize.xs, fontWeight: '700', textAlign: 'center' },
  rungLimit: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  rungThreshold: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'center' },
  faint: { color: colors.textFaint }
})
