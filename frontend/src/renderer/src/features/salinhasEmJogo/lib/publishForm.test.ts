import { describe, expect, it, vi } from 'vitest'
import {
  clampSize,
  defaultDraft,
  defaultPostChannel,
  draftError,
  maxFilled,
  sendDraft,
  toInput,
  withAudience,
  withChannels,
  withKind,
  withSize
} from './publishForm'

const now = new Date(2026, 11, 18, 15, 20)

describe('publishForm', () => {
  it('rascunho começa hoje, 2 h depois na hora cheia', () => {
    const d = defaultDraft(now, 'toca')
    expect(d.date).toBe('2026-12-18')
    expect(d.time).toBe('17:00')
    expect(d.kind).toBe('vagas')
    expect(d.audience).toBe('network')
  })

  it('escopo interno força vagas e não muda duelo entre servidores', () => {
    const draft = defaultDraft(now, 'toca')
    const internal = withAudience({ ...draft, kind: 'duelo', teamSize: 1 }, 'server')
    expect(internal).toMatchObject({ audience: 'server', kind: 'vagas' })
    expect(internal.teamSize).toBe(2)
    expect(withKind(internal, 'duelo')).toMatchObject({ audience: 'network', kind: 'duelo' })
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
    const ok = { ...defaultDraft(now, 'toca'), channelId: 'c1', postChannelId: 't1', game: 'CS2' }
    expect(draftError(ok, now)).toBeNull()
    expect(draftError({ ...ok, channelId: '' }, now)).toBe('Escolha a call da partida.')
    expect(draftError({ ...ok, postChannelId: '' }, now)).toBe(
      'Escolha o canal para avisar o time.'
    )
    expect(draftError({ ...ok, game: '  ' }, now)).toBe('Diga o jogo (até 64 caracteres).')
    expect(draftError({ ...ok, time: '15:22' }, now)).toMatch(/5 minutos/)
    expect(draftError({ ...ok, date: '2026-12-26' }, now)).toMatch(/7 dias/)
  })

  it('monta o pedido sem "já temos" no duelo', () => {
    const d = {
      ...defaultDraft(now, 'toca'),
      channelId: 'c1',
      postChannelId: 't1',
      game: ' CS2 ',
      kind: 'duelo' as const,
      filled: 2
    }
    const input = toInput(d)
    expect(input.game).toBe('CS2')
    expect(input.filled).toBe(0)
    expect(input.post_channel_id).toBe('t1')
    expect(input.audience).toBe('network')
    expect(new Date(input.starts_at).getHours()).toBe(17)
  })

  it('envia o alcance interno ao publicar vagas', () => {
    const d = {
      ...defaultDraft(now, 'toca'),
      channelId: 'c1',
      postChannelId: 't1',
      game: 'CS2',
      audience: 'server' as const
    }
    expect(toInput(d).audience).toBe('server')
  })
})

describe('sendDraft', () => {
  const ok = { ...defaultDraft(now, 'toca'), channelId: 'c1', postChannelId: 't1', game: 'CS2' }

  it('não chama a API com rascunho inválido', async () => {
    const publish = vi.fn()
    expect(await sendDraft({ ...ok, game: '' }, now, publish)).toEqual({
      match: null,
      error: 'Diga o jogo (até 64 caracteres).'
    })
    expect(publish).not.toHaveBeenCalled()
  })

  it('devolve a partida ou a mensagem do servidor', async () => {
    expect(await sendDraft(ok, now, async () => 'm1')).toEqual({ match: 'm1', error: null })
    const fail = async (): Promise<string> => {
      throw new Error('Você já tem 3 partidas abertas.')
    }
    expect(await sendDraft(ok, now, fail)).toEqual({
      match: null,
      error: 'Você já tem 3 partidas abertas.'
    })
    const silent = async (): Promise<string> => {
      throw 'x'
    }
    expect((await sendDraft(ok, now, silent)).error).toBe('Não deu para publicar.')
  })
})

describe('defaultPostChannel', () => {
  it('prefere o "geral" e pula voz e canais de sistema', () => {
    const list = [
      { id: 'm', name: 'musica', type: 'text', is_system: true },
      { id: 'v', name: 'Lobby', type: 'voice' },
      { id: 'c', name: 'clips', type: 'text' },
      { id: 'g', name: 'geral', type: 'text' }
    ]
    expect(defaultPostChannel(list)).toBe('g')
    expect(defaultPostChannel(list.slice(0, 3))).toBe('c')
    expect(defaultPostChannel([])).toBe('')
  })
})

describe('withChannels', () => {
  const list = [
    { id: 'v1', name: 'Lobby', type: 'voice' },
    { id: 'v2', name: 'Jogatina', type: 'voice' },
    { id: 'g', name: 'geral', type: 'text' },
    { id: 'c', name: 'clips', type: 'text' }
  ]
  it('preenche a call e o canal padrão quando não há escolha', () => {
    const d = withChannels(defaultDraft(now, 'toca'), list)
    expect(d.channelId).toBe('v1')
    expect(d.postChannelId).toBe('g')
  })
  it('mantém o que a pessoa escolheu; servidor sem canais limpa', () => {
    const chosen = { ...defaultDraft(now, 'toca'), channelId: 'v2', postChannelId: 'c' }
    expect(withChannels(chosen, list)).toMatchObject({ channelId: 'v2', postChannelId: 'c' })
    expect(withChannels(chosen, [])).toMatchObject({ channelId: '', postChannelId: '' })
  })
})
