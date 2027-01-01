import { Skia } from '@shopify/react-native-skia'
import type { ServerSticker } from '../../chat/api/stickers'
import { ensureMediaToken, invalidateMediaToken } from '../../chat/store/mediaToken'
import { customEmojiPicture, emojiPicture, stickerPicture } from './pictures'

jest.mock('../../../shared/lib/config', () => ({ API_BASE_URL: 'https://x' }))
jest.mock('../../chat/store/mediaToken', () => ({ ensureMediaToken: jest.fn(), invalidateMediaToken: jest.fn() }))

const skia = Skia as unknown as Record<string, unknown>
const image = { opened: true }
const sticker = { id: 's1', name: 'gato' } as ServerSticker
const answers = (...statuses: number[]) =>
  (global.fetch = jest.fn(async () => {
    const status = statuses.shift() ?? 200
    return { status, ok: status === 200, arrayBuffer: async () => new ArrayBuffer(3) }
  }) as never)

beforeEach(() => {
  jest.clearAllMocks()
  let turn = 0
  jest.mocked(ensureMediaToken).mockImplementation(async () => `t${++turn}`)
  skia.Data = { fromBytes: (bytes: Uint8Array) => bytes }
  skia.Image = { MakeImageFromEncoded: jest.fn(() => image) }
})

describe('figurinhas e emojis da foto', () => {
  it('figurinha e emoji de servidor: baixam com o token e levam o nome', async () => {
    answers()
    expect(await stickerPicture(sticker)).toEqual({ picture: image, label: 'gato' })
    expect(fetch).toHaveBeenLastCalledWith('https://x/stickers/s1/file?token=t1')
    expect(await customEmojiPicture({ id: 'e1', name: 'festa' } as never)).toEqual({ picture: image, label: 'festa' })
    expect(fetch).toHaveBeenLastCalledWith('https://x/emojis/e1/file?token=t2')
  })

  it('token vencido: pede outro e tenta uma vez; arquivo que não abre falha', async () => {
    answers(401, 200)
    await stickerPicture(sticker)
    expect(invalidateMediaToken).toHaveBeenCalledWith('t1')
    expect(fetch).toHaveBeenLastCalledWith('https://x/stickers/s1/file?token=t2')
    answers(404)
    await expect(stickerPicture(sticker)).rejects.toThrow('404')
    answers()
    skia.Image = { MakeImageFromEncoded: () => null }
    await expect(stickerPicture(sticker)).rejects.toThrow('não abre')
  })

  it('emoji comum é desenhado no meio de um quadrado', async () => {
    const calls: { op: string; text?: string; y?: number }[] = []
    skia.Surface = { Make: () => ({ getCanvas: () => ({ calls }), makeImageSnapshot: () => image }) }
    expect(await emojiPicture('🎄')).toEqual({ picture: image, label: '🎄' })
    expect(calls).toEqual([expect.objectContaining({ op: 'paragraph', text: '🎄', y: 64 })])
    skia.Surface = { Make: () => null }
    await expect(emojiPicture('🎄')).rejects.toThrow('memória')
  })
})
