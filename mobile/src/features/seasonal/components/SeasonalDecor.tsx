import { usePathname } from 'expo-router'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { isNatalTheme } from '../../../shared/theme/tokens'
import { useAppActive, useReduceMotion } from '../../profile/hooks/pauseSignals'
import { useNatalPrefsStore } from '../store/natalPrefsStore'
import { FestiveShow } from './FestiveShow'
import { LightString } from './LightString'
import { Snowfall } from './Snowfall'

/** Telas em que os botões não podem dividir o toque com um presente, e o vídeo é que importa (a visita é uma chamada). */
const CALL_SCREEN = /^\/(chamada|chamada-recebida|tela-cheia|visitas\/.+)$/

/** Os enfeites do tema de Natal. Com "reduzir movimento" fica só o pisca-pisca, aceso; nas telas de chamada, nada. */
export function Decor() {
  const { width: w, height: h } = useWindowDimensions()
  const { top } = useSafeAreaInsets()
  const active = useAppActive()
  const still = useReduceMotion()
  const inCallScreen = CALL_SCREEN.test(usePathname())
  const snow = useNatalPrefsStore((s) => s.snow)
  const fun = useNatalPrefsStore((s) => s.fun)
  const stage = { w, h }
  const running = active && !inCallScreen
  return (
    <View pointerEvents="box-none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.decor, inCallScreen && styles.hidden]}>
      <LightString width={w} top={top} running={running && !still} />
      {snow && !still ? <Snowfall stage={stage} running={running} /> : null}
      {fun && !still ? <FestiveShow stage={stage} paused={!running} /> : null}
    </View>
  )
}

/** Por cima do app inteiro; fora do tema de Natal não desenha nada. */
export function SeasonalDecor() {
  return isNatalTheme ? <Decor /> : null
}

const styles = StyleSheet.create({
  decor: { ...StyleSheet.absoluteFill },
  hidden: { display: 'none' }
})
