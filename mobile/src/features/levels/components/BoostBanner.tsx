import { StyleSheet, Text, View } from 'react-native'
import Animated, { FadeOut, SlideInLeft, SlideOutLeft } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { fontSize, spacing } from '../../../shared/theme/tokens'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useVoiceControlsStore } from '../../voice/store/voiceControlsStore'
import { useBoostEvents } from '../hooks/useBoostEvents'
import { pickBoostBanner, type BoostRank } from '../lib/boost'
import { useBoostStore } from '../store/boostStore'

/** S para cima: as bordas da tela piscam na cor do rank. */
function EdgeFlash({ rank }: { rank: BoostRank }) {
  return <Animated.View exiting={FadeOut.duration(400)} pointerEvents="none" style={[StyleSheet.absoluteFill, styles.edge, { borderColor: `${rank.color}aa` }]} />
}

function BannerCard({ rank, eligible }: { rank: BoostRank; eligible: number }) {
  return (
    <View style={[styles.card, { borderBottomColor: rank.color, shadowColor: rank.color, backgroundImage: `linear-gradient(90deg, ${rank.accent}f2, #0b0b10f2 70%)` }]}>
      <Text style={[styles.letter, { color: rank.color, textShadowColor: rank.accent }]}>{rank.letter}</Text>
      <View>
        <Text style={[styles.text, { color: rank.color }]}>{rank.text}</Text>
        <Text style={styles.detail}>{eligible > 0 ? `XP ${rank.label} · ${eligible} pessoas` : `XP ${rank.label}`}</Text>
      </View>
    </View>
  )
}

/**
 * Faixa do bônus de XP de call cheia (porte do BoostBanner do desktop, sem som nem faíscas): quando a call
 * ganha o bônus ou sobe de rank, a letra desliza pela esquerda e some sozinha. Só para quem está na call
 * e não está mutado (quem está pausado não ganha o bônus).
 */
export function BoostBanner() {
  useBoostEvents()
  const stored = useBoostStore((s) => s.celebration)
  const callId = useCallSessionStore((s) => s.callId)
  const paused = useVoiceControlsStore((s) => s.muted || s.deafened)
  const { top } = useSafeAreaInsets()
  const active = pickBoostBanner(stored, paused, callId)
  if (!active) return null
  const { celebration, rank } = active
  return (
    <View key={celebration.key} pointerEvents="none" style={StyleSheet.absoluteFill}>
      {rank.edgeFlash ? <EdgeFlash rank={rank} /> : null}
      <Animated.View
        entering={SlideInLeft.duration(240)}
        exiting={SlideOutLeft.duration(240)}
        accessible
        accessibilityRole="alert"
        accessibilityLabel={`Buff de XP ${rank.label}: ${rank.text}`}
        style={[styles.wrap, { top: top + 80 }]}
      >
        <BannerCard rank={rank} eligible={celebration.eligible} />
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, maxWidth: '92%' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.xl,
    paddingRight: spacing.xxl,
    borderBottomWidth: 3,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
    shadowOpacity: 0.6,
    shadowRadius: 15,
    elevation: 8
  },
  letter: { fontSize: 56, fontWeight: '900', fontStyle: 'italic', textShadowRadius: 6, textShadowOffset: { width: 2, height: 2 } },
  text: { fontSize: fontSize.lg, fontWeight: '900', fontStyle: 'italic' },
  detail: { color: '#e5e7eb', fontSize: fontSize.xs, fontWeight: '700' },
  edge: { borderWidth: 6 }
})
