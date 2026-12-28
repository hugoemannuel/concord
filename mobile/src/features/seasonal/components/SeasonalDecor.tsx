import { usePathname } from 'expo-router'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import { isNatalTheme } from '../../../shared/theme/tokens'
import { useAppActive, useReduceMotion } from '../../profile/hooks/pauseSignals'
import { useNatalPrefsStore } from '../store/natalPrefsStore'
import { FestiveShow } from './FestiveShow'
import { LightString } from './LightString'
import { Snowfall } from './Snowfall'

/** Telas em que os botões não podem dividir o toque com um presente, e o vídeo é que importa (a visita é uma chamada). */
const CALL_SCREEN = /^\/(chamada|chamada-recebida|tela-cheia|visitas\/.+)$/

/** O que os enfeites podem fazer agora: somem nas telas de chamada e param em segundo plano. */
function useDecorState() {
  const active = useAppActive()
  const still = useReduceMotion()
  const inCallScreen = CALL_SCREEN.test(usePathname())
  return { still, inCallScreen, running: active && !inCallScreen }
}

/** Neve, trenó e presentes. Com "reduzir movimento", nada; nas telas de chamada, também não. */
export function Decor() {
  const { width: w, height: h } = useWindowDimensions()
  const { still, inCallScreen, running } = useDecorState()
  const snow = useNatalPrefsStore((s) => s.snow)
  const fun = useNatalPrefsStore((s) => s.fun)
  const stage = { w, h }
  return (
    <View pointerEvents="box-none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.decor, inCallScreen && styles.hidden]}>
      {snow && !still ? <Snowfall stage={stage} running={running} /> : null}
      {fun && !still ? <FestiveShow stage={stage} paused={!running} /> : null}
    </View>
  )
}

/** O pisca-pisca, preso no alto das telas: abaixo dos avisos do topo, para não passar por cima do texto deles. */
export function Lights() {
  const { width } = useWindowDimensions()
  const { still, inCallScreen, running } = useDecorState()
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.decor, inCallScreen && styles.hidden]}>
      <LightString width={width} running={running && !still} />
    </View>
  )
}

export function SeasonalLights() {
  return isNatalTheme ? <Lights /> : null
}

/** Por cima do app inteiro; fora do tema de Natal não desenha nada. */
export function SeasonalDecor() {
  return isNatalTheme ? <Decor /> : null
}

const styles = StyleSheet.create({
  decor: { ...StyleSheet.absoluteFill },
  hidden: { display: 'none' }
})
