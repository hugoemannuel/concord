import { Skia } from '@shopify/react-native-skia'
import { fitWithin, isAnimatedImage, redrawImage, squareImage } from './artImage'

const mockHead = jest.fn<Uint8Array, []>()
const mockClose = jest.fn()
const mockWrite = jest.fn()
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'file:///cache' },
  File: jest.fn().mockImplementation((...parts: string[]) => ({ uri: parts.join('/'), create: jest.fn(), write: mockWrite, open: () => ({ readBytesSync: mockHead, close: mockClose }) }))
}))
jest.mock('@shopify/react-native-skia', () => ({ ImageFormat: { JPEG: 3, PNG: 4 }, Skia: {} }))

const webp = (chunk: string, flags: number): Uint8Array => Uint8Array.from([...Array(12).fill(0), ...[...chunk].map((c) => c.charCodeAt(0)), 0, 0, 0, 0, flags])

describe('isAnimatedImage', () => {
  it('GIF sempre conta; o WEBP diz no cabeçalho', () => {
    expect(isAnimatedImage({ uri: 'a', mimeType: 'image/gif' })).toBe(true)
    expect(isAnimatedImage({ uri: 'a', mimeType: 'image/png' })).toBe(false)
    mockHead.mockReturnValueOnce(webp('VP8X', 0x02)).mockReturnValueOnce(webp('VP8X', 0x10)).mockReturnValueOnce(webp('VP8 ', 0x02))
    expect([1, 2, 3].map(() => isAnimatedImage({ uri: 'a', mimeType: 'image/webp' }))).toEqual([true, false, false])
    expect(mockClose).toHaveBeenCalledTimes(3)
  })
})

describe('redrawImage', () => {
  const drawImageRect = jest.fn()
  const image = { width: () => 2560, height: () => 720 }
  const skia = Skia as unknown as Record<string, unknown>
  beforeEach(() => {
    Object.assign(skia, {
      Data: { fromURI: jest.fn().mockResolvedValue('data') },
      Image: { MakeImageFromEncoded: jest.fn(() => image) },
      AnimatedImage: { MakeAnimatedImageFromEncoded: jest.fn(() => null) },
      Surface: { Make: jest.fn(() => ({ getCanvas: () => ({ drawImageRect }), makeImageSnapshot: () => ({ encodeToBytes: () => Uint8Array.from([1, 2, 3]) }) })) },
      XYWHRect: (x: number, y: number, width: number, height: number) => ({ x, y, width, height }),
      Paint: () => 'paint'
    })
  })

  it('reduz sem esticar e grava um JPEG', async () => {
    const file = await redrawImage('file:///a.gif', { width: 1280, height: 720 })
    expect(file).toMatchObject({ mimeType: 'image/jpeg', size: 3, uri: expect.stringMatching(/^file:\/\/\/cache\/fundo-\d+\.jpg$/) })
    expect(drawImageRect).toHaveBeenCalledWith(image, { x: 0, y: 0, width: 2560, height: 720 }, { x: 0, y: 0, width: 1280, height: 360 }, 'paint')
    expect(mockWrite).toHaveBeenCalledWith(Uint8Array.from([1, 2, 3]))
  })

  it('o ícone sai quadrado, do meio da imagem, num PNG que guarda a transparência', async () => {
    drawImageRect.mockClear()
    const file = await squareImage('file:///a.png', 64)
    expect(file).toMatchObject({ mimeType: 'image/png', uri: expect.stringMatching(/icone-\d+\.png$/) })
    expect(drawImageRect).toHaveBeenCalledWith(image, { x: 920, y: 0, width: 720, height: 720 }, { x: 0, y: 0, width: 64, height: 64 }, 'paint')
  })

  it('imagem que não abre falha em vez de mandar um arquivo vazio', async () => {
    Object.assign(skia, { Image: { MakeImageFromEncoded: () => null } })
    await expect(redrawImage('x', { width: 1, height: 1 })).rejects.toThrow('Não foi possível ler a imagem.')
  })

  it('não amplia a pequena', () => {
    expect(fitWithin(100, 50, { width: 1280, height: 720 })).toEqual({ width: 100, height: 50 })
  })
})
