import { useEffect, useRef, useState } from 'react'
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native'
import { legible } from '../../../shared/theme/legible'
import { colors, spacing, veil } from '../../../shared/theme/tokens'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { LevelProgress } from '../api/levels'
import { useMyBoostPercent } from '../hooks/useMyBoost'
import { boostRank } from '../lib/boost'
import { formatVoiceTime, levelPercent, levelTier, minutesToNext } from '../lib/levels'
import { xpPauseLabel, type XpPauseReason } from '../lib/xpPause'
import { useLevelStore } from '../store/levelStore'
import { VoiceXpExplain } from './VoiceXpExplain'

/** O rank do bônus de call cheia ao lado do nível (o StyleRank da barra do desktop); pausado, nada. */
function BoostChip({ paused }: { paused: boolean }) {
  const rank = boostRank(useMyBoostPercent())
  if (!rank || paused) return null
  return (
    <Text
      accessibilityLabel={`Bônus de XP: rank ${rank.letter}, ${rank.label}`}
      style={[styles.boost, { color: legible(rank.color), borderColor: `${rank.color}88` }]}
    >
      {rank.letter} {rank.label}
    </Text>
  )
}

interface XpBarContentProps {
  me: LevelProgress
  pauseReason: XpPauseReason | null
}

/** O nível, o XP e o trilho. Pulsa ganhando XP; pausada, fica cinza. */
function XpBarContent({ me, pauseReason }: XpBarContentProps) {
  const paused = pauseReason !== null
  const pulse = useRef(new Animated.Value(paused ? 1 : 0.6)).current

  useEffect(() => {
    if (paused) {
      pulse.stopAnimation()
      pulse.setValue(1)
      return
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1100, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.6, duration: 1100, useNativeDriver: true })
      ])
    )
    loop.start()
    return () => loop.stop()
  }, [paused, pulse])

  const tier = levelTier(me.level)
  const percent = levelPercent(me.xp_into_level, me.xp_for_next)
  const fillStyle = [
    styles.fill,
    {
      width: `${percent}%` as const,
      backgroundColor: paused ? '#4b5563' : tier.color,
      opacity: paused ? 1 : pulse,
      ...(!paused && percent === 0 ? { minWidth: 6 } : {})
    }
  ]

  return (
    <>
      <View style={styles.row}>
        <View style={styles.left}>
          <Text style={[styles.level, { color: paused ? colors.textFaint : legible(tier.color) }]}>Nível {me.level}</Text>
          <BoostChip paused={paused} />
        </View>
        <Text style={styles.xp}>{pauseReason ? xpPauseLabel(pauseReason) : `${me.xp_into_level}/${me.xp_for_next} XP`}</Text>
      </View>
      <View style={styles.track}>
        <Animated.View testID="xp-bar-fill" style={fillStyle} />
      </View>
    </>
  )
}

/** Barra de XP de quem está logado, na chamada. Tocar nela explica como o XP funciona. */
export function XpBar({ pauseReason }: { pauseReason: XpPauseReason | null }) {
  const me = useLevelStore((s) => s.me)
  const [explaining, setExplaining] = useState(false)
  if (!me) return null
  const minutes = minutesToNext(me.xp_into_level, me.xp_for_next)
  return (
    <>
      <Pressable
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: levelPercent(me.xp_into_level, me.xp_for_next) }}
        accessibilityLabel={`Nível ${me.level}. ${formatVoiceTime(me.voice_seconds)} de call no total, faltam cerca de ${minutes} min para o nível ${me.level + 1}.`}
        accessibilityHint="Toque para ver como funciona o seu XP"
        onPress={() => setExplaining(true)}
        hitSlop={{ top: 10, bottom: 10 }}
        style={styles.box}
      >
        <XpBarContent me={me} pauseReason={pauseReason} />
      </Pressable>
      {explaining ? (
        <ModalSheet title="Como funciona o seu XP" onClose={() => setExplaining(false)}>
          <VoiceXpExplain me={me} pauseReason={pauseReason} />
        </ModalSheet>
      ) : null}
    </>
  )
}

const styles = StyleSheet.create({
  box: { gap: 4, paddingHorizontal: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  left: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  level: { fontSize: 11, fontWeight: '700' },
  boost: { paddingHorizontal: 4, borderWidth: 1, borderRadius: 4, fontSize: 10, fontWeight: '900', fontStyle: 'italic' },
  xp: { color: colors.textFaint, fontSize: 10 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: veil(0.1) },
  fill: { height: '100%', borderRadius: 3 }
})
