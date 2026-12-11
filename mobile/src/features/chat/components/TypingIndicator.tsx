import { useEffect, useRef } from 'react'
import { Animated, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { typingSegments } from '../lib/typing'

/** Os três pontinhos pulando, como o .typing-dots do desktop. */
function Dots() {
  const values = useRef([0, 1, 2].map(() => new Animated.Value(0.3))).current
  useEffect(() => {
    const loops = values.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 150),
          Animated.timing(v, { toValue: 1, duration: 300, useNativeDriver: true }),
          Animated.timing(v, { toValue: 0.3, duration: 300, useNativeDriver: true }),
          Animated.delay((2 - i) * 150)
        ])
      )
    )
    loops.forEach((l) => l.start())
    return () => loops.forEach((l) => l.stop())
  }, [values])
  return (
    <View style={styles.dots}>
      {values.map((v, i) => (
        <Animated.View key={i} style={[styles.dot, { opacity: v }]} />
      ))}
    </View>
  )
}

/**
 * "Fulano está digitando…" logo acima do campo. Fica por cima do fim da lista (não empurra o chat), e o leitor de
 * tela anuncia quando muda.
 */
export function TypingIndicator({ names }: { names: string[] }) {
  const segments = typingSegments(names)
  return (
    <View pointerEvents="none" style={styles.anchor}>
      {segments.length > 0 ? (
        <View accessibilityLiveRegion="polite" style={styles.bar}>
          <Dots />
          <Text style={styles.text} numberOfLines={1}>
            {segments.map((s, i) => (
              <Text key={i} style={s.bold ? styles.bold : undefined}>
                {s.text}
              </Text>
            ))}
          </Text>
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  anchor: { height: 0, zIndex: 1 },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    backgroundColor: 'rgba(26,26,30,0.92)'
  },
  dots: { flexDirection: 'row', gap: 3 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.textNormal },
  text: { flex: 1, color: colors.textMuted, fontSize: fontSize.sm },
  bold: { color: colors.textNormal, fontWeight: '600' }
})
