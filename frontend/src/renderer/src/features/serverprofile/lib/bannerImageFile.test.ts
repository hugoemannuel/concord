import { afterEach, describe, expect, it, vi } from 'vitest'

const shrink = vi.hoisted(() => vi.fn(async () => new Blob(['menor'], { type: 'image/jpeg' })))
vi.mock('../../appearance/lib/themeImageFile', async (original) => ({
  ...(await original<typeof import('../../appearance/lib/themeImageFile')>()),
  shrinkImage: shrink
}))

import { ART_ACCEPT, isAnimatedImage, prepareArtImage } from './bannerImageFile'

const webp = (chunk: string, flags: number): File =>
  new File([`RIFF\0\0\0\0WEBP${chunk}\x0a\0\0\0`, new Uint8Array([flags, 0, 0])], 'a.webp', { type: 'image/webp' })
const gif = (size = 10): File => new File([new Uint8Array(size)], 'a.gif', { type: 'image/gif' })
const png = new File(['x'], 'a.png', { type: 'image/png' })

function fakeCanvas(): void {
  vi.stubGlobal('createImageBitmap', async () => ({ width: 2560, height: 720, close: () => {} }))
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({ drawImage: () => {} }),
    toBlob: (done: (b: Blob) => void) => done(new Blob([`${canvas.width}x${canvas.height}`]))
  }
  vi.stubGlobal('document', { createElement: () => canvas })
}

afterEach(() => vi.unstubAllGlobals())

describe('isAnimatedImage', () => {
  it('GIF sempre; WEBP pelo cabeçalho', async () => {
    expect(await isAnimatedImage(gif())).toBe(true)
    expect(await isAnimatedImage(webp('VP8X', 0x12))).toBe(true)
    expect(await isAnimatedImage(webp('VP8X', 0x10))).toBe(false)
    expect(await isAnimatedImage(webp('VP8 ', 0x02))).toBe(false)
    expect(await isAnimatedImage(new File(['RIFF'], 'a.webp', { type: 'image/webp' }))).toBe(false)
    expect(await isAnimatedImage(png)).toBe(false)
  })
})

describe('prepareArtImage', () => {
  it('banner animado vai inteiro, com o quadro parado reduzido', async () => {
    fakeCanvas()
    const file = gif()
    const ready = await prepareArtImage(file, 'banner')
    expect(ready).toMatchObject({ file })
    expect(await ('still' in ready ? ready.still?.text() : '')).toBe('1280x360')
    expect(shrink).not.toHaveBeenCalled()
  })

  it('imagem parada é reduzida, sem quadro à parte', async () => {
    const ready = await prepareArtImage(png, 'banner')
    expect(ready).not.toHaveProperty('still')
    expect(shrink).toHaveBeenCalledWith(png)
  })

  it('fora do banner nada anima: GIF é recusado e WEBP animado vira imagem parada', async () => {
    expect(await prepareArtImage(gif(), 'still')).toEqual({ problem: 'Escolha uma imagem PNG, JPEG ou WEBP.' })
    expect(await prepareArtImage(webp('VP8X', 0x02), 'still')).not.toHaveProperty('still')
    expect(ART_ACCEPT.still).not.toContain('gif')
  })

  it('diz o que está errado', async () => {
    expect(await prepareArtImage(gif(10 * 1024 * 1024 + 1), 'banner')).toEqual({
      problem: 'Arquivo muito grande: essa imagem animada tem 10,1 MB e o limite é 10 MB.'
    })
    expect(await prepareArtImage(new File(['x'], 'a.svg', { type: 'image/svg+xml' }), 'banner')).toEqual({
      problem: 'Escolha uma imagem PNG, JPEG, WEBP ou GIF.'
    })
  })
})
