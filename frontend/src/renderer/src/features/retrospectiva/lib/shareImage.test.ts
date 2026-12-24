import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MUITO } from './fakeStories'
import { drawShareCard } from './shareCard'
import { canShareImage, copyCard, paintShareCard, shareCard } from './shareImage'

vi.mock('./shareCard', async (original) => ({ ...(await original<object>()), drawShareCard: vi.fn() }))

const png = new Blob(['png'], { type: 'image/png' })
const canvas = (blob: Blob | null = png): HTMLCanvasElement =>
  ({ getContext: () => ({}), toBlob: (done: (b: Blob | null) => void) => done(blob) }) as unknown as HTMLCanvasElement

class FakeImage {
  src = ''
  decode = (): Promise<void> => Promise.resolve()
}

beforeEach(() => {
  vi.stubGlobal('Image', FakeImage)
  vi.stubGlobal('document', { fonts: { load: vi.fn().mockResolvedValue([]) } })
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue('foto'))
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

const avatarDrawn = (): unknown => vi.mocked(drawShareCard).mock.calls[0][2].avatar
const withPhoto = { ...MUITO, person: { name: 'Marina', avatar_url: '/api/profile-media/x' } }

describe('paintShareCard', () => {
  it('desenha com a foto da pessoa', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(png)))
    await paintShareCard(canvas(), withPhoto)
    expect(avatarDrawn()).toBe('foto')
  })

  it.each([
    ['a foto não existe mais', vi.fn().mockResolvedValue(new Response(null, { status: 404 }))],
    ['sem rede', vi.fn().mockRejectedValue(new TypeError('rede'))]
  ])('%s: o cartão sai mesmo assim, com a inicial', async (_name, fetchMock) => {
    vi.stubGlobal('fetch', fetchMock)
    await paintShareCard(canvas(), withPhoto)
    expect(avatarDrawn()).toBeNull()
  })

  it('quem não tem foto não faz pedido nenhum', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    await paintShareCard(canvas(), MUITO)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(avatarDrawn()).toBeNull()
  })
})

describe('compartilhar', () => {
  it('só onde o aparelho aceita arquivo', () => {
    vi.stubGlobal('navigator', {})
    expect(canShareImage()).toBe(false)
    vi.stubGlobal('navigator', { share: vi.fn(), canShare: () => true })
    expect(canShareImage()).toBe(true)
  })

  it('manda o PNG; fechar a folha sem escolher não é erro', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { share })
    expect(await shareCard(canvas(), 2026)).toBe(true)
    expect(share.mock.calls[0][0].files[0].name).toBe('retrospectiva-salinha-2026.png')
    share.mockRejectedValue(new DOMException('fechou', 'AbortError'))
    expect(await shareCard(canvas(), 2026)).toBe(false)
    share.mockRejectedValue(new DOMException('não pode', 'NotAllowedError'))
    await expect(shareCard(canvas(), 2026)).rejects.toThrow('não pode')
  })

  it('copiar leva o PNG para a área de transferência', async () => {
    const write = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { write } })
    vi.stubGlobal('ClipboardItem', class { constructor(readonly items: Record<string, Promise<Blob>>) {} })
    await copyCard(canvas())
    expect(await write.mock.calls[0][0][0].items['image/png']).toBe(png)
  })
})
