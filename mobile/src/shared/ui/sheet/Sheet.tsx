import type { ReactNode } from 'react'
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { FadeOut, SlideOutDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useKeyboardOverlap } from '../../hooks/useKeyboardOverlap'
import { colors, spacing, surfaceFill } from '../../theme/tokens'
import { ErrorBoundary } from '../ErrorBoundary'
import { SheetDragArea } from './SheetDragArea'
import { SheetPortal } from './sheetHost'
import { SHEET_OUT, useSheetMotion } from './useSheetMotion'

export interface SheetProps {
  /** O toque fora, para o leitor de tela ("Fechar enquetes"). */
  closeLabel: string
  /** Sem ele (ex.: salvando) a folha não fecha por toque fora, arraste nem voltar. */
  onClose?: () => void
  /** O Voltar do Android, quando ele não fecha a folha (ex.: do detalhe para a lista). */
  onBack?: () => void
  /** Título e botões do topo: arrastar por aqui também fecha. */
  header?: ReactNode
  /** Altura fixa (listas e grades que buscam); sem ela, a folha tem o tamanho do conteúdo. */
  height?: ViewStyle['height']
  maxHeight?: ViewStyle['maxHeight']
  style?: StyleProp<ViewStyle>
  children: ReactNode
}

function SheetFrame({ closeLabel, onClose, header, height, maxHeight = '90%', style, children }: SheetProps) {
  const insets = useSafeAreaInsets()
  const { ref, overlap, onLayout } = useKeyboardOverlap()
  const { motion, onLayout: onSheetLayout, sheetStyle, backdropStyle } = useSheetMotion()
  const typing = overlap > 0
  // Com o teclado aberto sobra pouco: a folha de altura fixa usa tudo o que ficou.
  const size = { height: typing && height !== undefined ? ('100%' as const) : height, maxHeight }
  return (
    <View ref={ref} testID="folha" onLayout={onLayout} style={[styles.frame, { paddingTop: insets.top, paddingBottom: overlap }]}>
      <Animated.View style={[StyleSheet.absoluteFill, backdropStyle]}>
        <Animated.View exiting={FadeOut.duration(SHEET_OUT.duration)} style={styles.fill}>
          <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={closeLabel} />
        </Animated.View>
      </Animated.View>
      <Animated.View exiting={SlideOutDown.duration(SHEET_OUT.duration)} style={[styles.slot, size]}>
        <Animated.View
          onLayout={onSheetLayout}
          style={[styles.sheet, surfaceFill, height !== undefined && styles.fill, { paddingBottom: typing ? spacing.md : Math.max(spacing.md, insets.bottom) }, style, sheetStyle]}
        >
          <SheetDragArea motion={motion} onClose={onClose}>
            {header}
          </SheetDragArea>
          <ErrorBoundary>{children}</ErrorBoundary>
        </Animated.View>
      </Animated.View>
    </View>
  )
}

/**
 * Folha de baixo: fundo que escurece no lugar, sobe e desce, fecha por toque fora, voltar do Android ou arrastando a
 * alça, e sobe com o teclado. O conteúdo comprido vai num ScrollView. Para título e X, use o ModalSheet.
 */
export function Sheet(props: SheetProps) {
  return (
    <SheetPortal onBack={props.onBack ?? props.onClose}>
      <SheetFrame {...props} />
    </SheetPortal>
  )
}

/** Folha no tablet: centralizada, sem esticar. */
const SHEET_MAX = 640

const styles = StyleSheet.create({
  frame: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  fill: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  slot: { width: '100%', maxWidth: SHEET_MAX, alignSelf: 'center' },
  sheet: { flexShrink: 1, backgroundColor: colors.bgFloating, borderTopLeftRadius: 16, borderTopRightRadius: 16, paddingHorizontal: spacing.lg }
})
