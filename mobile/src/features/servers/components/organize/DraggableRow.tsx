import { Ionicons } from '@expo/vector-icons'
import { useEffect } from 'react'
import { StyleSheet, Text, View, type AccessibilityActionEvent } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { ROW_HEIGHT, type FingerMove } from '../../hooks/useRowDrag'
import type { ReorderRow } from '../../lib/reorderRows'

const ICON = { text: 'text-outline', voice: 'volume-high', forum: 'chatbubbles' } as const
const STEPS = [
  { name: 'up', label: 'Mover para cima' },
  { name: 'down', label: 'Mover para baixo' }
]

interface DraggableRowProps {
  row: ReorderRow
  /** O lugar na tela; null = escondida (os canais, enquanto se arrasta uma categoria). */
  slot: number | null
  dragging: boolean
  fingerTop: SharedValue<number>
  onStart: () => void
  onMove: (finger: FingerMove) => void
  onEnd: () => void
  /** Subir e descer pelo leitor de tela, sem arrastar. */
  onStep: (direction: 'up' | 'down') => void
}

function RowIcon({ row }: { row: ReorderRow }) {
  if (row.kind === 'category') return <Ionicons name="folder-outline" size={18} color={colors.textMuted} />
  if (row.type === 'text') return <Text style={styles.hash}>#</Text>
  return <Ionicons name={ICON[row.type ?? 'text']} size={18} color={colors.interactiveNormal} />
}

/** Uma linha de "Organizar canais": a alça arrasta; as outras linhas abrem espaço. */
export function DraggableRow({ row, slot, dragging, fingerTop, onStart, onMove, onEnd, onStep }: DraggableRowProps) {
  const top = useSharedValue((slot ?? 0) * ROW_HEIGHT)
  useEffect(() => {
    if (slot !== null) top.value = withTiming(slot * ROW_HEIGHT, { duration: 160 })
  }, [slot, top])
  const place = useAnimatedStyle(() => ({ transform: [{ translateY: dragging ? fingerTop.value : top.value }] }), [dragging])
  const pan = Gesture.Pan()
    .withTestId(`arrastar-${row.id}`)
    .runOnJS(true)
    .minDistance(0)
    .onStart(onStart)
    .onUpdate(onMove)
    .onFinalize(onEnd)
  const isCategory = row.kind === 'category'
  return (
    <Animated.View style={[styles.slot, place, dragging && styles.dragging, slot === null && styles.hidden]} pointerEvents={slot === null ? 'none' : 'auto'}>
      <View
        accessible
        accessibilityLabel={isCategory ? `Categoria ${row.name}` : row.name}
        accessibilityActions={STEPS}
        onAccessibilityAction={({ nativeEvent }: AccessibilityActionEvent) => onStep(nativeEvent.actionName === 'up' ? 'up' : 'down')}
        style={[styles.row, !isCategory && styles.channel]}
      >
        <RowIcon row={row} />
        <Text numberOfLines={1} style={[styles.name, isCategory && styles.category]}>
          {row.name}
        </Text>
        <GestureDetector gesture={pan}>
          <View style={styles.handle}>
            <Ionicons name="reorder-three-outline" size={24} color={colors.interactiveNormal} />
          </View>
        </GestureDetector>
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  slot: { position: 'absolute', left: 0, right: 0, top: 0, height: ROW_HEIGHT, paddingVertical: 2 },
  dragging: { zIndex: 1, elevation: 6, opacity: 0.95 },
  hidden: { opacity: 0 },
  row: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingLeft: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgAccent },
  channel: { marginLeft: spacing.lg },
  hash: { width: 18, color: colors.interactiveNormal, fontSize: fontSize.lg, textAlign: 'center' },
  name: { flex: 1, color: colors.textSecondary, fontSize: fontSize.md },
  category: { color: colors.textStrong, fontWeight: '700' },
  handle: { width: MIN_TOUCH, height: '100%', alignItems: 'center', justifyContent: 'center' }
})
