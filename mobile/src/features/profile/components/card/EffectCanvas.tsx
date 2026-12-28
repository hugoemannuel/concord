import { Canvas, Picture } from '@shopify/react-native-skia'
import { StyleSheet } from 'react-native'
import { useEffectMotion } from '../../hooks/useEffectMotion'
import { useEffectPicture } from '../../hooks/useEffectPicture'
import type { EffectFx } from '../../lib/cardLook'
import { NonInteractive } from './NonInteractive'

interface EffectCanvasProps {
  fx: EffectFx
  width: number
  height: number
  /** Altura da faixa do topo, para o efeito que fica só nela. */
  bannerHeight: number
}

/** O efeito animado do tema por cima do cartão (camada não interativa: os links continuam tocáveis). */
export function EffectCanvas({ fx, width, height, bannerHeight }: EffectCanvasProps) {
  const drawn = fx.look.area === 'banner' ? Math.min(height, bannerHeight) : height
  const picture = useEffectPicture(fx, width, drawn, useEffectMotion())
  if (!picture) return null
  return (
    <NonInteractive testID="card-effect" style={{ bottom: height - drawn, opacity: fx.look.opacity }}>
      <Canvas style={StyleSheet.absoluteFill}>
        <Picture picture={picture} />
      </Canvas>
    </NonInteractive>
  )
}
