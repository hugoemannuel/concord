import { BlendMode, Skia, TileMode, type SkCanvas, type SkPaint, type SkRect } from '@shopify/react-native-skia'
import type { FxLook } from '../effectLook'
import type { Ctx } from '../effects/types'
import { createSkiaCtx } from './skiaCtx'

// Os passos depois do desenho da cena (postFx.ts do desktop, ADR 0054): a mistura de cor pinta só o que já
// está desenhado, o brilho soma o quadro desfocado por cima dele e "só o banner" some aos poucos na base.
// Sem nada escolhido, a cena desenha direto no canvas, como sempre.

/** Um pouco de transparência deixa aparecer o sombreado da própria cena. */
const TINT_ALPHA = 0.9
const RAINBOW_STOPS = 7
const RAINBOW_DEG_PER_S = 40
const GLOW_BLUR = 6
/** Onde o efeito que fica só no banner começa a sumir. */
const FADE_FROM = 0.72

/** Cor de matiz `hue` com a saturação e a luz do arco-íris do desktop (92%, 62%), em #rrggbb. */
function rainbowColor(hue: number): string {
  const a = 0.92 * 0.38
  const part = (n: number): string => {
    const k = (n + hue / 30) % 12
    return Math.round(255 * (0.62 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
      .toString(16)
      .padStart(2, '0')
  }
  return `#${part(0)}${part(8)}${part(4)}`
}

/** As cores da mistura em `t` segundos, do canto de cima ao de baixo; [] = não pinta. */
export function tintColors(palette: string, color: string, color2: string, t: number): string[] {
  if (palette === 'duo') return [color, color2]
  if (palette !== 'rainbow') return []
  return Array.from({ length: RAINBOW_STOPS }, (_, i) => rainbowColor((i * 60 + t * RAINBOW_DEG_PER_S) % 360))
}

export interface EffectFrame {
  look: FxLook
  color: string
  width: number
  height: number
  /** Segundos desde que o efeito começou (o arco-íris anda com ele). */
  t: number
}

type Draw = (ctx: Ctx) => void

function gradientPaint(colors: string[], positions: number[] | null, to: { x: number; y: number }, blend: BlendMode): SkPaint {
  const paint = Skia.Paint()
  paint.setShader(Skia.Shader.MakeLinearGradient({ x: 0, y: 0 }, to, colors.map((c) => Skia.Color(c)), positions, TileMode.Clamp))
  paint.setBlendMode(blend)
  return paint
}

function drawTinted(canvas: SkCanvas, rect: SkRect, frame: EffectFrame, draw: Draw): void {
  const colors = tintColors(frame.look.palette, frame.color, frame.look.color2, frame.t)
  if (colors.length === 0) return draw(createSkiaCtx(canvas))
  const paint = gradientPaint(colors, null, { x: frame.width, y: frame.height }, BlendMode.SrcATop)
  paint.setAlphaf(TINT_ALPHA)
  canvas.saveLayer()
  draw(createSkiaCtx(canvas))
  canvas.drawRect(rect, paint)
  canvas.restore()
}

function drawGlowing(canvas: SkCanvas, rect: SkRect, frame: EffectFrame, draw: Draw): void {
  const recorder = Skia.PictureRecorder()
  drawTinted(recorder.beginRecording(rect), rect, frame, draw)
  const scene = recorder.finishRecordingAsPicture()
  const halo = Skia.Paint()
  halo.setImageFilter(Skia.ImageFilter.MakeBlur(GLOW_BLUR, GLOW_BLUR, TileMode.Decal))
  halo.setBlendMode(BlendMode.Plus)
  halo.setAlphaf(frame.look.glow)
  canvas.drawPicture(scene)
  canvas.saveLayer(halo)
  canvas.drawPicture(scene)
  canvas.restore()
}

/** Desenha um quadro do efeito com a mistura de cor, o brilho e a área escolhidos. */
export function paintEffect(canvas: SkCanvas, frame: EffectFrame, draw: Draw): void {
  const rect = Skia.XYWHRect(0, 0, frame.width, frame.height)
  const paint = frame.look.glow > 0 ? drawGlowing : drawTinted
  if (frame.look.area !== 'banner') return paint(canvas, rect, frame, draw)
  canvas.saveLayer()
  paint(canvas, rect, frame, draw)
  canvas.drawRect(rect, gradientPaint(['#000000', '#000000', '#00000000'], [0, FADE_FROM, 1], { x: 0, y: frame.height }, BlendMode.DstIn))
  canvas.restore()
}
