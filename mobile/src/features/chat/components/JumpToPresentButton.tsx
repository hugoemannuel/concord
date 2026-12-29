import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { jumpLabel, newCountText } from '../lib/jumpToPresent'

/** Botão redondo no canto da lista: volta às mensagens recentes e mostra quantas chegaram. */
export function JumpToPresentButton({ visible, newCount, onPress }: { visible: boolean; newCount: number; onPress: () => void }) {
  if (!visible) return null
  const badge = newCountText(newCount)
  return (
    <Animated.View entering={FadeInDown.duration(160)} exiting={FadeOutDown.duration(120)} style={styles.anchor}>
      <Pressable accessibilityRole="button" accessibilityLabel={jumpLabel(newCount)} onPress={onPress} hitSlop={spacing.sm} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        <Ionicons name="arrow-down" size={22} color={colors.textStrong} />
        {badge ? (
          <View style={styles.badge}>
            <Text style={styles.count} maxFontSizeMultiplier={1.2}>
              {badge}
            </Text>
          </View>
        ) : null}
      </Pressable>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  anchor: { position: 'absolute', right: spacing.lg, bottom: spacing.md },
  button: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.borderNormal,
    backgroundColor: colors.bgFloating,
    elevation: 6
  },
  pressed: { backgroundColor: colors.bgAccent },
  badge: { position: 'absolute', top: -8, right: -4, minWidth: 20, height: 20, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.brand },
  count: { color: colors.white, fontSize: fontSize.xs, fontWeight: '700' }
})
