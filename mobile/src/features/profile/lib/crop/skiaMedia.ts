// A parte do Skia do recorte: abre o arquivo escolhido, desenha o pedaço pedido e codifica.
import { AlphaType, ColorType, FilterMode, ImageFormat, MipmapMode, Skia, type SkImage } from '@shopify/react-native-skia'
import type { FrameSource } from './cropGif'
import type { Size, SourceRect } from './cropMath'

const FAIL = 'Não foi possível gerar a imagem.'
const UNREADABLE = 'Não foi possível abrir essa imagem.'
const WEBP_QUALITY = 92

export async function openImage(uri: string): Promise<SkImage> {
  const image = Skia.Image.MakeImageFromEncoded(await Skia.Data.fromURI(uri))
  if (!image) throw new Error(UNREADABLE)
  return image
}

export const sizeOf = (image: SkImage): Size => ({ width: image.width(), height: image.height() })

/** Desenha o pedaço da imagem no tamanho pedido, em memória (sem GPU: é uma imagem só). */
function drawn(image: SkImage, rect: SourceRect, out: Size): SkImage {
  const surface = Skia.Surface.Make(out.width, out.height)
  if (!surface) throw new Error(FAIL)
  const [from, to] = [Skia.XYWHRect(rect.sx, rect.sy, rect.sw, rect.sh), Skia.XYWHRect(0, 0, out.width, out.height)]
  surface.getCanvas().drawImageRectOptions(image, from, to, FilterMode.Linear, MipmapMode.Linear)
  return surface.makeImageSnapshot()
}

/** O pedaço da imagem em WebP. */
export function cropToWebp(image: SkImage, rect: SourceRect, out: Size): Uint8Array {
  return drawn(image, rect, out).encodeToBytes(ImageFormat.WEBP, WEBP_QUALITY)
}

function rgba(image: SkImage, { width, height }: Size): Uint8Array {
  const pixels = image.readPixels(0, 0, { width, height, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul })
  if (!(pixels instanceof Uint8Array)) throw new Error(FAIL)
  return pixels
}

/** Os quadros do GIF, um de cada vez, já no pedaço escolhido. */
export async function openGifFrames(uri: string, rect: SourceRect): Promise<FrameSource> {
  const data = await Skia.Data.fromURI(uri)
  const open = () => {
    const image = Skia.AnimatedImage.MakeAnimatedImageFromEncoded(data)
    if (!image) throw new Error('Não foi possível ler os quadros desse GIF.')
    return image
  }
  let gif = open()
  return {
    count: gif.getFrameCount(),
    pixels: (size) => {
      const frame = gif.getCurrentFrame()
      if (!frame) throw new Error(FAIL)
      return rgba(drawn(frame, rect, size), size)
    },
    durationMs: () => gif.currentFrameDuration(),
    next: () => void gif.decodeNextFrame(),
    // SkAnimatedImage no react-native-skia não expõe reset(): recria a partir do mesmo buffer em memória.
    reset: () => {
      gif = open()
    }
  }
}
