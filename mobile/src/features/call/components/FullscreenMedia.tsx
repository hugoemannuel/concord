import { useEffect, useRef, useState, type ReactNode } from 'react'
import { StyleSheet, Text, View, type AccessibilityActionEvent } from 'react-native'
import { GestureDetector } from 'react-native-gesture-handler'
import Animated from 'react-native-reanimated'
import { darkColors, fontSize, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { useLayoutSize } from '../../chat/hooks/useLayoutSize'
import { useZoomGestures } from '../../chat/hooks/useZoomGestures'
import { MAX_ZOOM } from '../../chat/lib/imageZoom'

interface FullscreenMediaProps {
  name: string
  onClose: () => void
  /** Quem assiste e o som da transmissão; a câmera não tem. */
  controls?: ReactNode
  /** Desenhando: a camada que recebe o dedo. O zoom volta ao normal e para até ela sair. */
  touchLayer?: ReactNode
  children: ReactNode
}

const ACTIVATE = [{ name: 'activate' as const }]
/** Uma mídia só: arrastar para o lado não troca. */
const ALONE = { prev: false, next: false }

/** Transmissão ou câmera em tela cheia: pinça e duplo toque dão zoom, um toque mostra ou esconde os botões e arrastar para cima ou para baixo sai. */
export function FullscreenMedia({ name, onClose, controls, touchLayer, children }: FullscreenMediaProps) {
  const { size, onLayout } = useLayoutSize()
  const [bare, setBare] = useState(false)
  const toggle = (): void => setBare((now) => !now)
  const zoom = useZoomGestures({ ...size, viewWidth: size.width, viewHeight: size.height }, { onTap: toggle, onClose, neighbors: ALONE, onSwipe: () => {} })
  const { zoomBy } = zoom
  const locked = touchLayer !== undefined
  const resetZoom = useRef(() => {})
  useEffect(() => {
    resetZoom.current = () => zoomBy(1 / MAX_ZOOM)
  })
  useEffect(() => {
    if (locked) resetZoom.current()
  }, [locked])
  const onAccessibilityAction = (e: AccessibilityActionEvent): void => {
    if (e.nativeEvent.actionName === 'activate') toggle()
  }
  return (
    <View style={styles.screen} onLayout={onLayout}>
      <GestureDetector gesture={zoom.gesture}>
        <View style={styles.fill} pointerEvents={locked ? 'none' : 'auto'} accessible accessibilityRole="button" accessibilityLabel={bare ? 'Mostrar botões' : 'Esconder botões'} accessibilityActions={ACTIVATE} onAccessibilityAction={onAccessibilityAction}>
          <Animated.View style={[styles.fill, zoom.animatedStyle]}>{children}</Animated.View>
        </View>
      </GestureDetector>
      {touchLayer}
      {bare && !locked ? null : (
        <>
          <View style={[styles.bar, styles.top]}>
            <Text style={styles.name} numberOfLines={1}>
              {name}
            </Text>
            <IconButton icon="contract" label="Sair da tela cheia" onMedia onPress={onClose} />
          </View>
          {controls ? <View style={[styles.bar, styles.bottom]}>{controls}</View> : null}
        </>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000', overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
  bar: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, backgroundColor: 'rgba(0,0,0,0.6)' },
  top: { top: 0 },
  bottom: { bottom: 0 },
  name: { flex: 1, color: darkColors.white, fontSize: fontSize.md, fontWeight: '700' }
})
