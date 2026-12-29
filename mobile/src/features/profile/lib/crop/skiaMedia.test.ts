import { Skia } from '@shopify/react-native-skia'
import { openGifFrames } from './skiaMedia'

describe('openGifFrames', () => {
  it('reset recria o decodificador a partir do mesmo buffer em memória (sem reler a URI)', async () => {
    const data = { bytes: new Uint8Array([1, 2, 3]) }
    const fromURI = jest.fn().mockResolvedValue(data)
    const makeDecoder = () => {
      let frame = 0
      return {
        getFrameCount: () => 2,
        getCurrentFrame: () => ({ id: frame }),
        currentFrameDuration: () => (frame === 0 ? 50 : 80),
        // Como um GIF de repetição finita: trava no último quadro.
        decodeNextFrame: () => {
          if (frame < 1) frame++
          return frame < 1 ? 50 : -1
        }
      }
    }
    const makeAnimated = jest.fn(() => makeDecoder())
    const skia = Skia as unknown as Record<string, unknown>
    const prevData = skia.Data
    const prevAnimated = skia.AnimatedImage
    skia.Data = { fromURI }
    skia.AnimatedImage = { MakeAnimatedImageFromEncoded: makeAnimated }

    try {
      const source = await openGifFrames('file:///a.gif', { sx: 0, sy: 0, sw: 2, sh: 2 })
      expect(source.count).toBe(2)
      expect(source.durationMs()).toBe(50)
      source.next()
      expect(source.durationMs()).toBe(80)
      // Sem reset, continuaria preso no último quadro.
      source.next()
      expect(source.durationMs()).toBe(80)
      source.reset?.()
      expect(source.durationMs()).toBe(50)
      expect(fromURI).toHaveBeenCalledTimes(1)
      expect(makeAnimated).toHaveBeenCalledTimes(2)
      expect(makeAnimated).toHaveBeenLastCalledWith(data)
    } finally {
      skia.Data = prevData
      skia.AnimatedImage = prevAnimated
    }
  })
})
