import { Skia } from '@shopify/react-native-skia'
import { File } from 'expo-file-system'
import { openImage, sizeOf } from '../../profile/lib/crop/skiaMedia'
import { ORIGINAL, rotateRight } from './editState'
import { editableType, exportPhoto, FAILED, openPhoto, TOO_BIG, UNREADABLE } from './photo'

jest.mock('../../profile/lib/crop/skiaMedia', () => ({ openImage: jest.fn(), sizeOf: jest.fn() }))
jest.mock('./renderScene', () => ({ renderScene: jest.fn() }))
jest.mock('expo-file-system', () => ({ File: jest.fn(), FileMode: { ReadOnly: 'r' }, Paths: { cache: 'cache' } }))

const JPEG = [0xff, 0xd8, 0xff]
const file = { uri: 'file:///praia.jpg', name: 'praia.jpg', mimeType: 'image/jpeg', size: 1000 }
const image = { dispose: jest.fn() }
const written = jest.fn()
const close = jest.fn()

/** O disco do aparelho: o começo do arquivo e o que foi gravado. */
function disk(head: number[]): void {
  jest.mocked(File).mockImplementation(((dir: string, name?: string) => ({
    uri: name ? `file:///${dir}/${name}` : dir,
    open: () => ({ readBytesSync: () => new Uint8Array(head), close }),
    create: jest.fn(),
    write: written
  })) as never)
}

function surface(encode: (format: number, quality: number) => Uint8Array | null): { dispose: jest.Mock } {
  const picture = { encodeToBytes: jest.fn(encode), dispose: jest.fn() }
  const made = { getCanvas: () => ({}), makeImageSnapshot: () => picture, dispose: jest.fn() }
  ;(Skia as unknown as Record<string, unknown>).Surface = { Make: jest.fn(() => made) }
  return picture
}

beforeEach(() => {
  jest.clearAllMocks()
  disk(JPEG)
  jest.mocked(openImage).mockResolvedValue(image as never)
  jest.mocked(sizeOf).mockReturnValue({ width: 400, height: 200 })
})

describe('editableType', () => {
  it('lê o começo do arquivo e o fecha; o que não abre não é editável', () => {
    expect(editableType(file.uri)).toBe('image/jpeg')
    expect(close).toHaveBeenCalledTimes(1)
    jest.mocked(File).mockImplementation(() => {
      throw new Error('sumiu')
    })
    expect(editableType(file.uri)).toBeNull()
  })
})

describe('openPhoto', () => {
  it('guarda o tamanho e solta a imagem', async () => {
    expect(await openPhoto(file)).toEqual({ file, type: 'image/jpeg', natural: { width: 400, height: 200 } })
    expect(image.dispose).toHaveBeenCalled()
  })

  it('grande demais, animada ou quebrada: diz o motivo', async () => {
    jest.mocked(sizeOf).mockReturnValue({ width: 16320, height: 12240 })
    await expect(openPhoto(file)).rejects.toThrow(TOO_BIG)
    jest.mocked(openImage).mockRejectedValue(new Error('x'))
    await expect(openPhoto(file)).rejects.toThrow(UNREADABLE)
    disk([0x47, 0x49, 0x46])
    await expect(openPhoto(file)).rejects.toThrow(UNREADABLE)
  })
})

describe('exportPhoto', () => {
  const photo = { file, type: 'image/jpeg' as const, natural: { width: 400, height: 200 } }

  it('grava no formato do original, com o tamanho novo, e solta a memória', async () => {
    const picture = surface(() => new Uint8Array(7))
    const out = await exportPhoto(photo, rotateRight(ORIGINAL))
    expect(out).toMatchObject({ name: 'praia.jpg', mimeType: 'image/jpeg', size: 7, width: 200, height: 400 })
    expect(out.uri).toMatch(/^file:\/\/\/cache\/editada-.*\.jpg$/)
    expect(written).toHaveBeenCalledWith(new Uint8Array(7))
    expect(image.dispose).toHaveBeenCalled()
    expect(picture.dispose).toHaveBeenCalled()
  })

  it('PNG que incharia sai em WebP', async () => {
    const MB = 1024 * 1024
    surface((format) => new Uint8Array(format === 4 ? 2 * MB : 10))
    expect(await exportPhoto({ ...photo, type: 'image/png' }, ORIGINAL)).toMatchObject({ name: 'praia.webp', mimeType: 'image/webp', size: 10 })
  })

  it('sem memória para desenhar ou codificar, falha com o aviso', async () => {
    surface(() => null)
    await expect(exportPhoto(photo, ORIGINAL)).rejects.toThrow(FAILED)
    ;(Skia as unknown as Record<string, unknown>).Surface = { Make: () => null }
    await expect(exportPhoto(photo, ORIGINAL)).rejects.toThrow(FAILED)
  })
})
