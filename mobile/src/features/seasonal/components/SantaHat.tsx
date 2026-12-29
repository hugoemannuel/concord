import { Canvas, Circle, Group, Path, RoundedRect } from '@shopify/react-native-skia'
import type { StyleProp, ViewStyle } from 'react-native'
import { natalDecor } from '../../../shared/theme/natalTheme'
import { isNatalTheme } from '../../../shared/theme/tokens'

const BOX = { w: 32, h: 28 }

/** Gorro de Natal para pendurar num canto de quem o chama. Só aparece com o tema de Natal em uso; é decoração. */
export function SantaHat({ width, style }: { width: number; style?: StyleProp<ViewStyle> }) {
  if (!isNatalTheme) return null
  const scale = width / BOX.w
  return (
    <Canvas testID="santa-hat" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{ width, height: BOX.h * scale }, style]}>
      <Group transform={[{ scale }]}>
        <Path path="M5 20C6 9 13 3 21 4c5 1 8 5 8 10-2-3-5-4-8-3 2 3 3 6 3 9Z" color={natalDecor.hat} />
        <RoundedRect x={2.5} y={18.5} width={24} height={6.5} r={3.25} color={natalDecor.snow} />
        <Circle cx={28.8} cy={15.4} r={3.1} color={natalDecor.snow} />
      </Group>
    </Canvas>
  )
}
