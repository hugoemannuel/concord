import { ColorMatrix, FractalNoise, Path, RoundedRect } from '@shopify/react-native-skia'
import { radius } from '../../../../shared/theme/tokens'
import { texturePath } from '../../lib/cardTexture'

/** Ruído em cinza médio, com a força dele na transparência (a mesma matriz do desktop). */
const GRAIN = [0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0.5, 0, 0, 0, 0.32, 0]

interface CardTextureProps {
  texture: string
  /** Cor do texto do cartão: a textura segue o texto claro ou escuro. */
  ink: string
  width: number
  height: number
}

/** A textura por cima do fundo do cartão; vai dentro de um Canvas do Skia. */
export function CardTexture({ texture, ink, width, height }: CardTextureProps) {
  if (texture === 'grain') {
    return (
      <RoundedRect x={0} y={0} width={width} height={height} r={radius.lg}>
        <FractalNoise freqX={0.85} freqY={0.85} octaves={2} />
        <ColorMatrix matrix={GRAIN} />
      </RoundedRect>
    )
  }
  const drawn = texturePath(texture, width, height)
  if (!drawn) return null
  return <Path path={drawn.path} style="stroke" strokeWidth={drawn.strokeWidth} strokeCap={drawn.round ? 'round' : 'butt'} color={ink} opacity={drawn.opacity} />
}
