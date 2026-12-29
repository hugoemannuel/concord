import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { SlideOutDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useKeyboardOverlap } from '../../hooks/useKeyboardOverlap'
import { colors } from '../../theme/tokens'
import { ErrorBoundary } from '../ErrorBoundary'
import { SheetPortal } from './sheetHost'
import { SHEET_OUT, useSheetMotion } from './useSheetMotion'

function FullFrame({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets()
  const { ref, overlap, onLayout } = useKeyboardOverlap()
  const { onLayout: onSheetLayout, sheetStyle } = useSheetMotion()
  return (
    <View ref={ref} onLayout={onLayout} style={StyleSheet.absoluteFill}>
      <Animated.View exiting={SlideOutDown.duration(SHEET_OUT.duration)} style={styles.fill}>
        <Animated.View onLayout={onSheetLayout} style={[styles.screen, { paddingTop: insets.top, paddingBottom: Math.max(overlap, insets.bottom) }, sheetStyle]}>
          {children}
        </Animated.View>
      </Animated.View>
    </View>
  )
}

/** Folha em tela cheia (busca, catálogos): sobe por cima do app, com área segura e teclado, e o voltar fecha. */
export function FullSheet({ onClose, children }: { onClose?: () => void; children: ReactNode }) {
  return (
    <SheetPortal onBack={onClose}>
      <FullFrame>
        <ErrorBoundary onBack={onClose}>{children}</ErrorBoundary>
      </FullFrame>
    </SheetPortal>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.bgPrimary }
})
