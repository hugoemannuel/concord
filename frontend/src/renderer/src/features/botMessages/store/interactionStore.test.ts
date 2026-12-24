import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ sendInteraction: vi.fn() }))
vi.mock('../api/interactions', () => api)

import { ApiError } from '../../../shared/api/client'
import { NO_ANSWER } from '../lib/interactionText'
import { componentKey, useInteractionStore as store } from './interactionStore'
import type { Message } from '../../chat/api/messages'

const ROOM = 'channel:c1'
const bot = { id: 'b1', display_name: 'Dado' }
const command = { room: ROOM, bot, command: 'rolar', options: { lados: 6 } }
const click = { room: ROOM, bot, messageId: 'm1', customId: 'ok' }
const KEY = componentKey('m1', 'ok')
const event = (type: string, payload: object): void =>
  store.getState().handleWsEvent({ type: `interaction:${type}`, payload })
const pending = (key: string): unknown => store.getState().pending.find((p) => p.key === key)
const reply = (id: string, over: Partial<Message> = {}): Message => ({
  id,
  author_id: 'b1',
  content: id,
  created_at: '2026-12-23T10:00:00Z',
  ...over
})

describe('interactionStore', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    store.getState().reset()
    api.sendInteraction.mockReset().mockResolvedValue({ interaction_id: 'i1' })
  })
  afterEach(() => vi.useRealTimers())

  it('botão: espera e volta ao normal quando a interação termina', async () => {
    const sent = store.getState().pressComponent(click)
    expect(pending(KEY)).toMatchObject({ status: 'waiting' })
    await sent
    expect(api.sendInteraction).toHaveBeenCalledWith(ROOM, {
      type: 'component',
      message_id: 'm1',
      custom_id: 'ok'
    })
    event('update', { interaction_id: 'i1', channel_id: 'c1' })
    expect(pending(KEY)).toBeUndefined()
  })

  it('o mesmo botão não manda duas vezes enquanto espera', async () => {
    void store.getState().pressComponent(click)
    await store.getState().pressComponent(click)
    expect(api.sendInteraction).toHaveBeenCalledTimes(1)
  })

  it('o bot não respondeu: o servidor avisa, e um novo clique tenta de novo', async () => {
    await store.getState().pressComponent(click)
    event('failed', { interaction_id: 'i1', reason: 'timeout' })
    expect(pending(KEY)).toMatchObject({ status: 'failed', error: NO_ANSWER })
    await store.getState().pressComponent(click)
    expect(pending(KEY)).toMatchObject({ status: 'waiting' })
    expect(api.sendInteraction).toHaveBeenCalledTimes(2)
  })

  it('sem nenhum aviso do servidor (WebSocket caiu), desiste sozinho', async () => {
    await store.getState().pressComponent(click)
    vi.advanceTimersByTime(9_999)
    expect(pending(KEY)).toMatchObject({ status: 'waiting' })
    vi.advanceTimersByTime(1)
    expect(pending(KEY)).toMatchObject({ status: 'failed', error: NO_ANSWER })
  })

  it('adiada: continua esperando até 15 minutos', async () => {
    await store.getState().runCommand(command)
    event('deferred', { interaction_id: 'i1' })
    vi.advanceTimersByTime(60_000)
    expect(store.getState().pending).toMatchObject([{ status: 'deferred', label: '/rolar' }])
    vi.advanceTimersByTime(15 * 60_000)
    expect(store.getState().pending).toMatchObject([{ status: 'failed' }])
  })

  it('evento que chega antes da resposta do POST vale do mesmo jeito', async () => {
    let answer: (v: { interaction_id: string }) => void = () => {}
    api.sendInteraction.mockReturnValue(new Promise((r) => (answer = r)))
    const sent = store.getState().pressComponent(click)
    event('update', { interaction_id: 'i9' })
    expect(pending(KEY)).toBeDefined()
    answer({ interaction_id: 'i9' })
    await sent
    expect(pending(KEY)).toBeUndefined()
  })

  it('adiou e respondeu antes do POST voltar: valem os dois, na ordem', async () => {
    let answer: (v: { interaction_id: string }) => void = () => {}
    api.sendInteraction.mockReturnValue(new Promise((r) => (answer = r)))
    const sent = store.getState().runCommand(command)
    event('deferred', { interaction_id: 'i9' })
    event('update', { interaction_id: 'i9' })
    answer({ interaction_id: 'i9' })
    await sent
    expect(store.getState().pending).toEqual([])
  })

  it('efêmera: entra na sala, muda, sai pelo bot ou pela pessoa', async () => {
    await store.getState().runCommand(command)
    event('reply', { interaction_id: 'i1', channel_id: 'c1', message: reply('e1') })
    event('reply', { interaction_id: 'i1', channel_id: 'c1', message: reply('e2') })
    expect(store.getState().pending).toEqual([])
    expect(store.getState().replies.map((r) => [r.room, r.message.id, r.interactionId])).toEqual([
      [ROOM, 'e1', 'i1'],
      [ROOM, 'e2', 'i1']
    ])
    event('update', { interaction_id: 'i2', channel_id: 'c1', message: reply('e1', { content: 'novo' }) })
    expect(store.getState().replies[0].message.content).toBe('novo')
    event('update', { interaction_id: 'i1', channel_id: 'c1', deleted_message_id: 'e1' })
    store.getState().dismissReply('e2')
    expect(store.getState().replies).toEqual([])
  })

  it('efêmera numa DM vai para a conversa', () => {
    event('reply', { interaction_id: 'i1', conversation_id: 'd1', message: reply('e1') })
    expect(store.getState().replies[0].room).toBe('conversation:d1')
  })

  it('evento fora do formato não faz nada', () => {
    event('reply', { interaction_id: 'i1', channel_id: 'c1' })
    event('modal', { interaction_id: 'i1', channel_id: 'c1', title: 'x' })
    store.getState().handleWsEvent({ type: 'interaction:novidade', payload: null })
    expect(store.getState()).toMatchObject({ replies: [], modal: null, pending: [] })
  })

  it('comando recusado: quem chamou recebe o erro e nada fica esperando', async () => {
    const err = new ApiError(400, 'Opção inválida', 'invalid_option', { option: 'lados' })
    api.sendInteraction.mockRejectedValue(err)
    await expect(store.getState().runCommand(command)).rejects.toBe(err)
    expect(store.getState().pending).toEqual([])
  })

  it('botão recusado: o motivo fica embaixo dele', async () => {
    api.sendInteraction.mockRejectedValue(new ApiError(403, 'Você não pode usar isto.'))
    await store.getState().pressComponent(click)
    expect(pending(KEY)).toMatchObject({ status: 'failed', error: 'Você não pode usar isto.' })
  })

  it('tentar de novo repete o comando com as mesmas opções', async () => {
    await store.getState().runCommand(command)
    event('failed', { interaction_id: 'i1', reason: 'unavailable' })
    const [failed] = store.getState().pending
    expect(failed.error).toBe('O bot está fora do ar.')
    await store.getState().retry(failed.key)
    expect(api.sendInteraction).toHaveBeenCalledTimes(2)
    expect(api.sendInteraction.mock.calls[1]).toEqual(api.sendInteraction.mock.calls[0])
    expect(store.getState().pending).toMatchObject([{ status: 'waiting' }])
    store.getState().dismissPending(store.getState().pending[0].key)
    expect(store.getState().pending).toEqual([])
  })

  describe('modal', () => {
    const open = async (): Promise<void> => {
      await store.getState().pressComponent(click)
      event('modal', {
        interaction_id: 'i1',
        channel_id: 'c1',
        bot,
        custom_id: 'form',
        title: 'Conte mais',
        fields: [{ id: 'nome', label: 'Nome' }]
      })
    }

    it('abre no lugar da espera, manda e fecha quando o bot responde', async () => {
      await open()
      expect(pending(KEY)).toBeUndefined()
      expect(store.getState().modal).toMatchObject({ title: 'Conte mais', room: ROOM, bot })
      api.sendInteraction.mockResolvedValue({ interaction_id: 'i2' })
      await store.getState().submitModal({ nome: 'Ana' })
      expect(api.sendInteraction).toHaveBeenLastCalledWith(ROOM, {
        type: 'modal',
        interaction_id: 'i1',
        custom_id: 'form',
        values: { nome: 'Ana' }
      })
      expect(store.getState().modal).toMatchObject({ status: 'sending' })
      event('reply', { interaction_id: 'i2', channel_id: 'c1', message: reply('e1') })
      expect(store.getState().modal).toBeNull()
    })

    it('o bot não respondeu: o modal fica, com o que a pessoa escreveu', async () => {
      await open()
      api.sendInteraction.mockResolvedValue({ interaction_id: 'i2' })
      await store.getState().submitModal({ nome: 'Ana' })
      event('failed', { interaction_id: 'i2', reason: 'timeout' })
      expect(store.getState().modal).toMatchObject({ status: 'idle', error: NO_ANSWER })
    })

    it('o bot adiou: o modal sai da frente e a espera vai para o fim da conversa', async () => {
      await open()
      api.sendInteraction.mockResolvedValue({ interaction_id: 'i2' })
      await store.getState().submitModal({ nome: 'Ana' })
      event('deferred', { interaction_id: 'i2' })
      expect(store.getState().modal).toBeNull()
      expect(store.getState().pending).toMatchObject([{ kind: 'command', status: 'deferred', label: 'Conte mais' }])
      event('update', { interaction_id: 'i2' })
      expect(store.getState().pending).toEqual([])
    })

    it('usado em outro aparelho da conta: não abre aqui', () => {
      event('modal', { interaction_id: 'i9', channel_id: 'c1', bot, custom_id: 'form', title: 'x', fields: [{ id: 'a', label: 'A' }] })
      expect(store.getState().modal).toBeNull()
    })

    it('chegou antes de o pedido terminar: abre quando ele termina', async () => {
      let answer: (r: { interaction_id: string }) => void = () => {}
      api.sendInteraction.mockReturnValue(new Promise((r) => (answer = r)))
      const sent = store.getState().pressComponent(click)
      event('modal', { interaction_id: 'i1', channel_id: 'c1', bot, custom_id: 'form', title: 'Cedo', fields: [{ id: 'a', label: 'A' }] })
      expect(store.getState().modal).toBeNull()
      answer({ interaction_id: 'i1' })
      await sent
      expect(store.getState().modal).toMatchObject({ title: 'Cedo' })
    })

    it('recusa de um campo que não está no modal vira o erro geral', async () => {
      await open()
      api.sendInteraction.mockRejectedValue(new ApiError(400, 'Falta idade', 'invalid_option', { field: 'idade' }))
      await store.getState().submitModal({ nome: 'A' })
      expect(store.getState().modal).toMatchObject({ error: 'Falta idade', fieldErrors: {} })
    })

    it('recusa atrasada do modal fechado não suja o seguinte', async () => {
      await open()
      let refuse: (e: Error) => void = () => {}
      api.sendInteraction.mockReturnValue(new Promise((_, r) => (refuse = r)))
      const sent = store.getState().submitModal({ nome: 'A' })
      store.getState().closeModal()
      api.sendInteraction.mockResolvedValue({ interaction_id: 'i7' })
      await store.getState().pressComponent({ ...click, customId: 'outro' })
      event('modal', { interaction_id: 'i7', channel_id: 'c1', bot, custom_id: 'x', title: 'Outro', fields: [{ id: 'a', label: 'A' }] })
      refuse(new ApiError(500, 'x'))
      await sent
      expect(store.getState().modal).toMatchObject({ title: 'Outro', status: 'idle', error: null })
    })

    it('campo recusado: o erro vai para o campo', async () => {
      await open()
      api.sendInteraction.mockRejectedValue(new ApiError(400, 'Muito curto', 'invalid_option', { field: 'nome' }))
      await store.getState().submitModal({ nome: 'A' })
      expect(store.getState().modal).toMatchObject({ status: 'idle', error: null, fieldErrors: { nome: 'Muito curto' } })
    })

    it('fechar não deixa a resposta atrasada reabrir nada', async () => {
      await open()
      store.getState().closeModal()
      expect(store.getState().modal).toBeNull()
      event('failed', { interaction_id: 'i1', reason: 'timeout' })
      expect(store.getState()).toMatchObject({ modal: null, pending: [] })
    })
  })
})
