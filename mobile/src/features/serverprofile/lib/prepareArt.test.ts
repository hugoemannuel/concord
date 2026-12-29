import { isAnimatedImage, redrawImage } from './artImage'
import { prepareArt, type PickedImage } from './prepareArt'

jest.mock('./artImage', () => ({ isAnimatedImage: jest.fn(() => false), redrawImage: jest.fn() }))

const drawn = { uri: 'file:///cache/fundo.jpg', name: 'fundo.jpg', mimeType: 'image/jpeg', size: 10 }
const image = (over: Partial<PickedImage> = {}): PickedImage => ({ uri: 'file:///a.jpg', name: 'a.jpg', mimeType: 'image/jpeg', size: 1000, width: 800, height: 600, ...over })
const gif = (over: Partial<PickedImage> = {}) => image({ uri: 'file:///a.gif', name: 'a.gif', mimeType: 'image/gif', ...over })

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(isAnimatedImage).mockImplementation(({ mimeType }) => mimeType === 'image/gif')
  jest.mocked(redrawImage).mockResolvedValue(drawn)
})

describe('prepareArt', () => {
  it('GIF no banner vai inteiro, com o quadro parado junto', async () => {
    expect(await prepareArt(gif(), 'banner')).toEqual({ file: { ...gif(), still: drawn } })
    expect(redrawImage).toHaveBeenCalledWith('file:///a.gif', { width: 1280, height: 720 })
  })

  it('GIF pesado demais no banner: diz o limite', async () => {
    const result = await prepareArt(gif({ size: 11 * 1024 * 1024 }), 'banner')
    expect(result).toEqual({ problem: expect.stringContaining('10 MB') })
  })

  it('no fundo nada se mexe: do GIF vai o primeiro quadro', async () => {
    expect(await prepareArt(gif(), 'still')).toEqual({ file: drawn })
  })

  it('parada que já serve vai como está; grande demais, reduzida', async () => {
    expect(await prepareArt(image(), 'banner')).toEqual({ file: image() })
    expect(redrawImage).not.toHaveBeenCalled()
    expect(await prepareArt(image({ width: 4000, height: 3000 }), 'banner')).toEqual({ file: drawn })
  })

  it('formato que o aparelho não abre: diz quais servem', async () => {
    jest.mocked(redrawImage).mockRejectedValue(new Error('x'))
    expect(await prepareArt(image({ mimeType: 'application/pdf' }), 'still')).toEqual({ problem: 'Escolha uma imagem PNG, JPEG ou WEBP.' })
    expect(await prepareArt(image({ mimeType: 'application/pdf' }), 'banner')).toEqual({ problem: 'Escolha uma imagem PNG, JPEG, WEBP ou GIF.' })
  })
})
