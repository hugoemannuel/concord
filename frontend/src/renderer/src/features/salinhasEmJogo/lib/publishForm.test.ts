import { describe, expect, it, vi } from 'vitest'
import { clampSize, defaultDraft, draftError, maxFilled, sendDraft, toInput, withKind, withSize } from './publishForm'

const now = new Date(2026, 11, 18, 15, 20)

describe('publishForm', () => {
  it('rascunho começa hoje, 2 h depois na hora cheia', () => {
    const d = defaultDraft(now, 'toca')
    expect(d.date).toBe('2026-12-18')
    expect(d.time).toBe('17:00')
    expect(d.kind).toBe('vagas')
  })

  it('tamanho e "já temos" respeitam os limites', () => {
    expect(clampSize('vagas', 1)).toBe(2)
    expect(clampSize('vagas', 12)).toBe(10)
    expect(clampSize('duelo', 7)).toBe(5)
    const d = { ...defaultDraft(now, 'toca'), teamSize: 5, filled: 3 }
    expect(maxFilled(d)).toBe(3)
    expect(withSize(d, 3).filled).toBe(1)
    const duel = withKind(d, 'duelo')
    expect(duel.teamSize).toBe(5)
    expect(duel.filled).toBe(0)
  })

  it('aponta o primeiro problema', () => {
    const ok = { ...defaultDraft(now, 'toca'), channelId: 'c1', game: 'CS2' }
    expect(draftError(ok, now)).toBeNull()
    expect(draftError({ ...ok, channelId: '' }, now)).toBe('Escolha a call da partida.')
    expect(draftError({ ...ok, game: '  ' }, now)).toBe('Diga o jogo (até 64 caracteres).')
    expect(draftError({ ...ok, time: '15:22' }, now)).toMatch(/5 minutos/)
    expect(draftError({ ...ok, date: '2026-12-26' }, now)).toMatch(/7 dias/)
  })

  it('monta o pedido sem "já temos" no duelo', () => {
    const d = { ...defaultDraft(now, 'toca'), channelId: 'c1', game: ' CS2 ', kind: 'duelo' as const, filled: 2 }
    const input = toInput(d)
    expect(input.game).toBe('CS2')
    expect(input.filled).toBe(0)
    expect(new Date(input.starts_at).getHours()).toBe(17)
  })
})

describe('sendDraft', () => {
  const ok = { ...defaultDraft(now, 'toca'), channelId: 'c1', game: 'CS2' }

  it('não chama a API com rascunho inválido', async () => {
    const publish = vi.fn()
    expect(await sendDraft({ ...ok, game: '' }, now, publish)).toEqual({ match: null, error: 'Diga o jogo (até 64 caracteres).' })
    expect(publish).not.toHaveBeenCalled()
  })

  it('devolve a partida ou a mensagem do servidor', async () => {
    expect(await sendDraft(ok, now, async () => 'm1')).toEqual({ match: 'm1', error: null })
    const fail = async (): Promise<string> => {
      throw new Error('Você já tem 3 partidas abertas.')
    }
    expect(await sendDraft(ok, now, fail)).toEqual({ match: null, error: 'Você já tem 3 partidas abertas.' })
    const silent = async (): Promise<string> => {
      throw 'x'
    }
    expect((await sendDraft(ok, now, silent)).error).toBe('Não deu para publicar.')
  })
})
