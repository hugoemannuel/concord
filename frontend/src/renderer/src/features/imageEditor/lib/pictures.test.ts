import { describe, expect, it, vi } from 'vitest'
import type { ServerSticker } from '../../chat/api/stickers'
import type { Picture } from './layers'
import { emojiPicture, stickerPicture, type PictureDeps } from './pictures'

const bitmap = { width: 2, height: 1 } as Picture
const sticker = { id: 's1', name: 'gato' } as ServerSticker
const ID = '12345678-1234-1234-1234-123456789abc'

const setup = (...statuses: number[]): PictureDeps => {
  let turn = 0
  return {
    token: vi.fn(async () => `t${++turn}`),
    invalidate: vi.fn(),
    fetch: vi.fn(async () => new Response('x', { status: statuses.shift() ?? 200 })),
    decode: vi.fn(async () => bitmap),
    drawGlyph: vi.fn(async () => bitmap)
  }
}

describe('figurinhas e emojis da foto', () => {
  it('figurinha: baixa com o token e leva o nome', async () => {
    const deps = setup()
    expect(await stickerPicture(sticker, deps)).toEqual({ picture: bitmap, label: 'gato' })
    expect(deps.fetch).toHaveBeenCalledWith(expect.stringContaining('/stickers/s1/file?token=t1'), { cache: 'no-store' })
  })

  it('token vencido: pede outro e tenta uma vez; continuando ruim, falha', async () => {
    const deps = setup(401, 200)
    await stickerPicture(sticker, deps)
    expect(deps.invalidate).toHaveBeenCalledWith('t1')
    expect(deps.fetch).toHaveBeenLastCalledWith(expect.stringContaining('token=t2'), expect.anything())
    await expect(stickerPicture(sticker, setup(401, 401))).rejects.toThrow('401')
    await expect(stickerPicture(sticker, setup(404))).rejects.toThrow('404')
  })

  it('emoji comum é desenhado; o de servidor é baixado', async () => {
    const plain = setup()
    expect(await emojiPicture('🎄', plain)).toEqual({ picture: bitmap, label: '🎄' })
    expect(plain.fetch).not.toHaveBeenCalled()
    const custom = setup()
    expect(await emojiPicture(`<:festa:${ID}>`, custom)).toEqual({ picture: bitmap, label: 'festa' })
    expect(custom.fetch).toHaveBeenCalledWith(expect.stringContaining(`/emojis/${ID}/file`), expect.anything())
  })
})
