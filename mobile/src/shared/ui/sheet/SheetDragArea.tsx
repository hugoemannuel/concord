import { useEffect, useRef, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler'
import { withTiming } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { dragCloses } from '../../lib/sheetDrag'
import { colors, radius, spacing } from '../../theme/tokens'
import { useHasSheetHost } from './sheetHost'
import { SHEET_IN, SHEET_OUT, type SheetMotion } from './useSheetMotion'

/** Quem abriu pode não fechar (ex.: pedir confirmação antes): passado isto, a folha volta para o lugar. */
const REFUSED_MS = 120

interface SheetDragAreaProps {
  motion: SheetMotion
  /** Sem ele a folha não fecha e a alça não arrasta. */
  onClose?: () => void
  children?: ReactNode
}

function Handle({ children }: { children?: ReactNode }) {
  return (
    <View collapsable={false}>
      <View style={styles.handle} />
      {children}
    </View>
  )
}

function Draggable({ motion: { offset, height }, onClose, children }: SheetDragAreaProps) {
  const refused = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(refused.current), [])

  const settle = () => {
    'worklet'
    offset.value = withTiming(0, SHEET_IN)
  }
  const close = (): void => {
    onClose?.()
    refused.current = setTimeout(settle, REFUSED_MS)
  }
  const pan = usePanGesture({
    enabled: onClose !== undefined,
    // Só na vertical, e depois de uns pontos: o toque nos botões do cabeçalho continua toque.
    activeOffsetY: [-10, 10],
    failOffsetX: [-24, 24],
    testID: 'folha-arrastar',
    onUpdate: (e) => {
      'worklet'
      offset.value = Math.max(0, e.translationY)
    },
    onDeactivate: (e) => {
      'worklet'
      if (e.canceled || !dragCloses(e.translationY, e.velocityY, height.value)) return settle()
      offset.value = withTiming(height.value, SHEET_OUT, (finished) => {
        'worklet'
        if (finished) scheduleOnRN(close)
      })
    }
  })
  return (
    <GestureDetector gesture={pan}>
      <Handle>{children}</Handle>
    </GestureDetector>
  )
}

/** A alça e o cabeçalho da folha: arrastar para baixo fecha. */
export function SheetDragArea({ children, ...drag }: SheetDragAreaProps) {
  // Fora do SheetProvider não há raiz de gestos garantida.
  return useHasSheetHost() ? <Draggable {...drag}>{children}</Draggable> : <Handle>{children}</Handle>
}

const styles = StyleSheet.create({
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: radius.pill, backgroundColor: colors.borderStrong, marginTop: spacing.sm, marginBottom: spacing.md }
})
