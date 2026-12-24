jest.mock('../api/interactions', () => ({ listRoomCommands: jest.fn() }))

import * as interactions from '../api/interactions'
import { useCommandStore as store } from './commandStore'
import type { CommandBot } from '../lib/types'

const bot = { id: 'b1', username: 'b', display_name: 'B', commands: [] } as CommandBot

const api = jest.mocked(interactions)

describe('commandStore', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    store.getState().reset()
    api.listRoomCommands.mockReset().mockResolvedValue([bot])
  })

  it('busca uma vez por sala e guarda por um minuto', async () => {
    await Promise.all([store.getState().load('channel:c1'), store.getState().load('channel:c1')])
    await store.getState().load('channel:c1')
    expect(api.listRoomCommands).toHaveBeenCalledTimes(1)
    expect(store.getState().byRoom['channel:c1']).toEqual([bot])
    await store.getState().load('channel:c2')
    expect(api.listRoomCommands).toHaveBeenCalledTimes(2)
    jest.advanceTimersByTime(60_001)
    await store.getState().load('channel:c1')
    expect(api.listRoomCommands).toHaveBeenCalledTimes(3)
  })

  it('falhou: fica a lista que havia e a próxima vez tenta de novo', async () => {
    await store.getState().load('channel:c1')
    jest.advanceTimersByTime(60_001)
    api.listRoomCommands.mockRejectedValueOnce(new Error('rede'))
    await store.getState().load('channel:c1')
    expect(store.getState().byRoom['channel:c1']).toEqual([bot])
    await store.getState().load('channel:c1')
    expect(api.listRoomCommands).toHaveBeenCalledTimes(3)
  })
})
