import { useRef } from 'react'
import { useWindowDimensions, type LayoutChangeEvent } from 'react-native'
import { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated'

/** Duração da entrada e da saída. Com "remover animações" ligado no Android, o Reanimated vai direto ao fim. */
export const SHEET_IN = { duration: 240 }
export const SHEET_OUT = { duration: 180 }

export interface SheetMotion {
  /** Quanto a folha está abaixo do lugar dela, em dp (0 = aberta). */
  offset: SharedValue<number>
  height: SharedValue<number>
}

/** A folha sobe ao ser medida pela primeira vez, e o fundo escurece junto, no lugar. */
export function useSheetMotion() {
  const { height: windowHeight } = useWindowDimensions()
  const offset = useSharedValue(windowHeight)
  const height = useSharedValue(windowHeight)
  const opened = useRef(false)

  const onLayout = (event: LayoutChangeEvent): void => {
    const measured = event.nativeEvent.layout.height
    height.value = measured
    if (opened.current) return
    opened.current = true
    offset.value = measured
    offset.value = withTiming(0, SHEET_IN)
  }

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }))
  const backdropStyle = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, offset.value / Math.max(1, height.value)) }))
  const motion: SheetMotion = { offset, height }
  return { motion, onLayout, sheetStyle, backdropStyle }
}
