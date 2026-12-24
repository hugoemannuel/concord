import { describe, expect, it, vi, type Mock } from 'vitest'
import { fullBot } from './botFixture'
import { draftOf, draftErrors, isDirty, patchOf, saveDraft, type BotDraft, type SaveBotApi } from './botDraft'

const bot = fullBot({ bio: 'oi', accent_color: '#5865f2' })
const draft = (over: Partial<BotDraft> = {}): BotDraft => ({ ...draftOf(bot), ...over })

describe('rascunho do perfil do bot', () => {
  it('sem mudança não há o que salvar', () => {
    expect(isDirty(bot, draft())).toBe(false)
    expect(patchOf(bot, draft({ name: ' Ajudante ' }))).toEqual({})
  })

  it('manda só o que mudou; tirar a cor vai vazio', () => {
    expect(patchOf(bot, draft({ name: 'Novo', accent_color: null }))).toEqual({ name: 'Novo', accent_color: '' })
    expect(isDirty(bot, draft({ avatar: { kind: 'remove' } }))).toBe(true)
  })

  it('confere os limites antes do servidor', () => {
    expect(draftErrors(draft())).toEqual({})
    expect(draftErrors(draft({ name: '  ' })).name).toBeTruthy()
    expect(draftErrors(draft({ name: 'a​b' })).name).toBeTruthy()
    const long = draftErrors(draft({ name: 'x'.repeat(33), bio: 'x'.repeat(191), description: 'x'.repeat(401) }))
    expect(Object.keys(long).sort()).toEqual(['bio', 'description', 'name'])
  })
})

describe('salvar', () => {
  const api = (): { [K in keyof SaveBotApi]: Mock<SaveBotApi[K]> } => ({
    update: vi.fn().mockResolvedValue(fullBot({ name: 'texto' })),
    upload: vi.fn().mockResolvedValue(fullBot({ name: 'foto' })),
    removeImage: vi.fn().mockResolvedValue(fullBot({ name: 'sem banner' }))
  })
  const file = new Blob(['x'])

  it('texto, foto e banner, e devolve a ficha mais nova', async () => {
    const calls = api()
    const next = draft({
      name: 'Novo',
      avatar: { kind: 'set', file, previewUrl: 'blob:x', animated: false },
      banner: { kind: 'remove' }
    })
    const saved = await saveDraft(bot, next, calls, vi.fn())
    expect(calls.update).toHaveBeenCalledWith(bot.id, { name: 'Novo' })
    expect(calls.upload).toHaveBeenCalledWith(bot.id, 'avatar', file, undefined)
    expect(calls.removeImage).toHaveBeenCalledWith(bot.id, 'banner')
    expect(saved.name).toBe('sem banner')
  })

  it('a foto falhou: o nome que já valeu fica', async () => {
    const calls = api()
    calls.upload.mockRejectedValue(new Error('x'))
    const onStep = vi.fn()
    const next = draft({ name: 'Novo', avatar: { kind: 'set', file, previewUrl: 'blob:x', animated: false } })
    await expect(saveDraft(bot, next, calls, onStep)).rejects.toThrow()
    expect(onStep.mock.calls.map(([b]) => b.name)).toEqual(['texto'])
  })

  it('sem mudança, nenhum pedido', async () => {
    const calls = api()
    expect(await saveDraft(bot, draft(), calls, vi.fn())).toBe(bot)
    for (const fn of Object.values(calls)) expect(fn).not.toHaveBeenCalled()
  })
})
