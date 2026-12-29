import { Canvas, LinearGradient, RoundedRect, vec } from '@shopify/react-native-skia'
import { StyleSheet } from 'react-native'
import { radius } from '../../../../shared/theme/tokens'
import { gradientLine, prideStops } from '../../lib/cardGradient'
import type { CardBorder } from '../../lib/cardBorder'
import type { CardBackground, CardLook } from '../../lib/cardLook'
import { CardRing } from './CardRing'
import { CardTexture } from './CardTexture'
import { NonInteractive } from './NonInteractive'

interface Size {
  width: number
  height: number
}

/** Degradê na linha do ângulo do tema; o pride vira faixas duras. */
function Fill({ kind, colors, angle, width, height }: { kind: CardBackground['kind']; colors: string[]; angle: number } & Size) {
  const line = gradientLine(angle, width, height)
  const stops = kind === 'pride' ? prideStops(colors) : { colors, positions: undefined }
  return <LinearGradient start={vec(line.x0, line.y0)} end={vec(line.x1, line.y1)} colors={stops.colors} positions={stops.positions} />
}

function Background({ background, width, height }: { background: CardBackground } & Size) {
  return (
    <RoundedRect x={0} y={0} width={width} height={height} r={radius.lg}>
      <Fill kind={background.kind} colors={background.colors} angle={background.angle} width={width} height={height} />
    </RoundedRect>
  )
}

/** O traço é centrado na linha: o retângulo entra metade da espessura para a borda não vazar do cartão. */
function Border({ border, width, height }: { border: CardBorder } & Size) {
  const w = border.width
  const common = {
    style: 'stroke',
    strokeWidth: w,
    x: w / 2,
    y: w / 2,
    width: width - w,
    height: height - w,
    r: Math.max(0, radius.lg - w / 2)
  } as const
  if (border.ring) {
    return (
      <RoundedRect {...common}>
        <CardRing ring={border.ring} spinMs={border.spinMs} width={width} height={height} />
      </RoundedRect>
    )
  }
  if (border.kind === 'gradient') {
    return (
      <RoundedRect {...common}>
        <Fill kind="gradient" colors={border.colors} angle={135} width={width} height={height} />
      </RoundedRect>
    )
  }
  return <RoundedRect {...common} color={border.colors[0]} />
}

interface CardFrameProps extends Size {
  look: CardLook
  /** O fundo vai atrás do conteúdo; a borda vai por cima, senão o banner a cobre no topo. */
  layer: 'background' | 'border'
}

/**
 * Uma camada do desenho do tema (fundo em degradê ou pride com a textura, ou a borda), em um canvas do Skia. Só
 * desenha quando o tema pede (needsFrame) e o cartão já tem tamanho; sem nada a desenhar nessa camada, não monta canvas.
 */
export function CardFrame({ look, layer, width, height }: CardFrameProps) {
  if (width <= 0 || height <= 0) return null
  const { background, border, texture } = look
  const filled = background.kind !== 'solid'
  const showBackground = layer === 'background' && (filled || texture !== 'none')
  const showBorder = layer === 'border' && border.kind !== 'none' && border.width > 0
  if (!showBackground && !showBorder) return null
  return (
    <NonInteractive testID={`card-frame-${layer}`}>
      {/* key com o tamanho: no Android a superfície que cresce fica vazia na parte nova até o próximo desenho,
          e esta camada não anima (o efeito sim). Recriar no tamanho novo desenha de novo; muda raramente. */}
      <Canvas key={`${width}x${height}`} style={StyleSheet.absoluteFill}>
        {showBackground && filled ? <Background background={background} width={width} height={height} /> : null}
        {showBackground ? <CardTexture texture={texture} ink={look.textColor} width={width} height={height} /> : null}
        {showBorder ? <Border border={border} width={width} height={height} /> : null}
      </Canvas>
    </NonInteractive>
  )
}
