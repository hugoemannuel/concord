jest.mock('../api/interactions', () => ({ sendInteraction: jest.fn() }))

import * as interactions from '../api/interactions'
import { ApiError } from '../../../shared/api/client'
import { useCommandFormStore as store } from './commandFormStore'
import { useInteractionStore } from './interactionStore'
import type { BotCommand } from '../lib/types'

const ROOM = 'channel:c1'
const bot = { id: 'b1', display_name: 'Dado' }
const command: BotCommand = {
  name: 'rolar',
  description: '',
  options: [{ name: 'lados', description: '', type: 'integer', required: true }]
}
const form = (): ReturnType<typeof store.getState>['byRoom'][string] => store.getState().byRoom[ROOM]

const api = jest.mocked(interactions)

describe('commandFormStore', () => {
  beforeEach(() => {
    store.getState().reset()
    useInteractionStore.getState().reset()
    api.sendInteraction.mockReset().mockResolvedValue({ interaction_id: 'i1' })
    store.getState().open(ROOM, bot, command)
  })

  afterEach(() => useInteractionStore.getState().reset())

  it('com erro não manda, e diz qual campo focar', async () => {
    expect(await store.getState().submit(ROOM)).toBe('lados')
    expect(form()?.errors).toEqual({ lados: 'Preencha este campo.' })
    expect(api.sendInteraction).not.toHaveBeenCalled()
  })

  it('mexer no campo tira o erro dele', async () => {
    await store.getState().submit(ROOM)
    store.getState().change(ROOM, 'lados', { text: '6' })
    expect(form()).toMatchObject({ errors: {}, draft: { lados: { text: '6' } } })
  })

  it('manda e fecha', async () => {
    store.getState().change(ROOM, 'lados', { text: '6' })
    expect(await store.getState().submit(ROOM)).toBeNull()
    expect(api.sendInteraction).toHaveBeenCalledWith(ROOM, {
      type: 'command', bot_id: 'b1', command: 'rolar', options: { lados: 6 }
    })
    expect(form()).toBeUndefined()
  })

  it('recusa de uma opção vai para o campo; a do comando, para o formulário', async () => {
    store.getState().change(ROOM, 'lados', { text: '6' })
    api.sendInteraction.mockRejectedValueOnce(new ApiError(400, 'Só 20', 'invalid_option', { option: 'lados' }))
    expect(await store.getState().submit(ROOM)).toBe('lados')
    expect(form()).toMatchObject({ sending: false, errors: { lados: 'Só 20' }, error: null })
    api.sendInteraction.mockRejectedValueOnce(new ApiError(403, 'Sem permissão'))
    expect(await store.getState().submit(ROOM)).toBeNull()
    expect(form()).toMatchObject({ sending: false, error: 'Sem permissão', draft: { lados: { text: '6' } } })
  })

  it('recusa de uma opção que o formulário não tem vira o erro geral', async () => {
    store.getState().change(ROOM, 'lados', { text: '6' })
    api.sendInteraction.mockRejectedValueOnce(new ApiError(400, 'Falta a cor', 'invalid_option', { option: 'cor' }))
    expect(await store.getState().submit(ROOM)).toBeNull()
    expect(form()).toMatchObject({ error: 'Falta a cor', errors: {} })
  })

  it('o fim de um envio antigo não mexe no comando aberto depois', async () => {
    const other = { ...command, name: 'outro' }
    for (const end of ['certo', 'erro']) {
      store.getState().open(ROOM, bot, command)
      store.getState().change(ROOM, 'lados', { text: '6' })
      if (end === 'erro') api.sendInteraction.mockRejectedValueOnce(new ApiError(403, 'Não'))
      const sent = store.getState().submit(ROOM)
      store.getState().close(ROOM)
      store.getState().open(ROOM, bot, other)
      await sent
      expect(form()).toMatchObject({ command: { name: 'outro' }, error: null, sending: false })
    }
  })

  it('não manda duas vezes, e fechar no meio não reabre', async () => {
    store.getState().change(ROOM, 'lados', { text: '6' })
    const first = store.getState().submit(ROOM)
    await store.getState().submit(ROOM)
    store.getState().close(ROOM)
    await first
    expect(api.sendInteraction).toHaveBeenCalledTimes(1)
    expect(form()).toBeUndefined()
  })
})
