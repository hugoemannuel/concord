import { Canvas, Group, Path, RoundedRect } from '@shopify/react-native-skia'
import { Animated, StyleSheet, View } from 'react-native'
import { natalDecor } from '../../../shared/theme/natalTheme'
import { useLoop } from '../hooks/useLoop'
import { BULB_COLORS, SWAG, swagBulbs, wirePath } from '../lib/lightString'
import { phased, type Stop } from '../lib/loopStops'

const WIRE = wirePath()
const BULBS = swagBulbs()
/** Acesa ou fraca a maior parte do tempo, com duas viradas curtas por volta; cada cor na sua vez. */
const TWINKLE: Stop[] = [[0, 1], [0.42, 1], [0.5, 0.45], [0.92, 0.45], [1, 1]]
const TURNS = BULBS.map((bulb) => phased(TWINKLE, bulb.color / BULB_COLORS))
const indexes = (count: number): number[] => Array.from({ length: count }, (_, i) => i)

/**
 * Pisca-pisca no topo da tela: o fio, desenhado uma vez, e uma camada por cor, que pisca inteira (só a opacidade de
 * quatro camadas anima). Fica aceso sem piscar com "reduzir movimento" e em segundo plano.
 */
export function LightString({ width, top, running }: { width: number; top: number; running: boolean }) {
  const clock = useLoop(3600, running)
  const swags = indexes(Math.ceil(width / SWAG.width))
  return (
    <View testID="natal-lights" pointerEvents="none" style={[styles.string, { top }]}>
      <Canvas style={StyleSheet.absoluteFill}>
        {swags.map((swag) => (
          <Group key={swag} transform={[{ translateX: swag * SWAG.width }]}>
            <Path path={WIRE} style="stroke" strokeWidth={1.4} strokeCap="round" color={natalDecor.wire} />
            {BULBS.map((bulb) => (
              <RoundedRect key={bulb.color} x={bulb.x - 1.4} y={bulb.y - 0.4} width={2.8} height={2.6} r={0.7} color={natalDecor.wire} />
            ))}
          </Group>
        ))}
      </Canvas>
      {BULBS.map((bulb) => (
        <Animated.View key={bulb.color} style={[StyleSheet.absoluteFill, running && { opacity: clock.interpolate(TURNS[bulb.color]) }]}>
          {swags.map((swag) => (
            <View key={swag} style={[styles.bulb, { left: swag * SWAG.width + bulb.x - 2.5, top: bulb.y + 1.9, backgroundColor: natalDecor.bulbs[bulb.color], boxShadow: `0 0 4px ${natalDecor.bulbs[bulb.color]}` }]} />
          ))}
        </Animated.View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  string: { position: 'absolute', left: 0, right: 0, height: SWAG.height, overflow: 'hidden' },
  bulb: { position: 'absolute', width: 5, height: 7, borderRadius: 3 }
})
