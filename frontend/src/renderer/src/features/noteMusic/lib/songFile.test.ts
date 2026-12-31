import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ meta: vi.fn(), cut: vi.fn() }))
vi.mock('../../chat/lib/readMediaMeta', () => ({ readMediaMeta: h.meta }))
vi.mock('./clip/cutSong', () => ({ cutSong: h.cut }))

import { openSong, saveSong, type Song } from './songFile'

const file = (name = 'minha_musica.mp3', type = 'audio/mpeg'): File => new File([new Uint8Array(8)], name, { type })

beforeEach(() => {
  h.meta.mockReset().mockResolvedValue({ duration_ms: 90_000 })
  h.cut.mockReset()
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x')
})
afterEach(() => vi.restoreAllMocks())

describe('openSong', () => {
  it('abre com a duração e o nome sugerido', async () => {
    expect(await openSong(file())).toMatchObject({
      song: { url: 'blob:x', name: 'minha_musica.mp3', durationMs: 90_000 },
      title: 'minha musica'
    })
  })

  it('recusa o que não é áudio, o que não abre e o que não dá para ler', async () => {
    expect(await openSong(file('a.png', 'image/png'))).toEqual({ error: expect.stringContaining('áudio') })
    h.meta.mockResolvedValue({})
    expect(await openSong(file())).toEqual({ error: expect.stringContaining('abrir') })
    h.meta.mockResolvedValue({ duration_ms: 90_000 })
    const broken = file()
    vi.spyOn(broken, 'arrayBuffer').mockRejectedValue(new Error('sumiu'))
    expect(await openSong(broken)).toEqual({ error: expect.stringContaining('abrir') })
  })
})

describe('saveSong', () => {
  const song: Song = { bytes: new ArrayBuffer(4), url: 'blob:x', name: 'a', durationMs: 90_000 }
  const draft = { song, range: { startMs: 5_000, lengthMs: 30_000 }, title: ' Uma ', text: ' oi ' }
  const target = (save = vi.fn().mockResolvedValue(undefined)) => ({ text: '', save, remove: vi.fn() })

  it('corta, avisa que vai enviar e salva o nome e o texto aparados', async () => {
    h.cut.mockResolvedValue('trecho')
    const t = target()
    const sending = vi.fn()
    expect(await saveSong(draft, t, sending)).toBeNull()
    expect(h.cut).toHaveBeenCalledWith(expect.any(ArrayBuffer), draft.range, 90_000)
    expect(h.cut.mock.calls[0][0]).not.toBe(song.bytes)
    expect(sending).toHaveBeenCalledTimes(1)
    expect(t.save).toHaveBeenCalledWith('trecho', 'Uma', 'oi')
  })

  it('áudio que não abre nem chega a ser enviado', async () => {
    h.cut.mockRejectedValue(new Error('decode'))
    const t = target()
    expect(await saveSong(draft, t, vi.fn())).toContain('abrir')
    expect(t.save).not.toHaveBeenCalled()
  })

  it('recusa do servidor vira texto', async () => {
    h.cut.mockResolvedValue('trecho')
    expect(await saveSong(draft, target(vi.fn().mockRejectedValue({ status: 507 })), vi.fn())).toContain('sem espaço')
  })
})
