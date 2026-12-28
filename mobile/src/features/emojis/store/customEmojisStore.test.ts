import type { WsEvent } from '../../../shared/api/ws'
import { fetchMyEmojis } from '../api/emojis'
import { useCustomEmojisStore } from './customEmojisStore'

let mockEmit: (event: WsEvent) => void = () => {}
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: (l: (e: WsEvent) => void) => ((mockEmit = l), () => {}) }))
jest.mock('../api/emojis', () => ({ fetchMyEmojis: jest.fn() }))

const emoji = (id: string, name = id, server_id = 's1') => ({ id, name, server_id, uploader_id: 'u1' })
const fetched = jest.mocked(fetchMyEmojis)
const names = () => useCustomEmojisStore.getState().groups.map((g) => [g.server.name, ...g.items.map((i) => i.name)])

beforeEach(() => {
  jest.clearAllMocks()
  useCustomEmojisStore.setState({ groups: [], status: 'idle' })
  fetched.mockResolvedValue([{ server_id: 's1', server_name: 'Um', emojis: [emoji('a')] }])
})

describe('customEmojisStore', () => {
  it('carrega e guarda; falha depois mantém o que tinha, e a primeira falha aparece', async () => {
    fetched.mockRejectedValueOnce(new Error('rede'))
    await useCustomEmojisStore.getState().load()
    expect(useCustomEmojisStore.getState().status).toBe('failed')
    await useCustomEmojisStore.getState().load()
    expect(names()).toEqual([['Um', 'a']])
    fetched.mockRejectedValueOnce(new Error('rede'))
    await useCustomEmojisStore.getState().load()
    expect(useCustomEmojisStore.getState().status).toBe('ready')
    expect(names()).toEqual([['Um', 'a']])
  })

  it('os avisos do servidor criam (sem repetir), renomeiam e apagam na hora', async () => {
    await useCustomEmojisStore.getState().load()
    mockEmit({ type: 'emoji:created', payload: { server_id: 's1', emoji: emoji('b') } })
    mockEmit({ type: 'emoji:created', payload: { server_id: 's1', emoji: emoji('b') } })
    mockEmit({ type: 'emoji:updated', payload: { server_id: 's1', emoji: emoji('a', 'novo') } })
    expect(names()).toEqual([['Um', 'novo', 'b']])
    mockEmit({ type: 'emoji:deleted', payload: { server_id: 's1', emoji_id: 'a' } })
    expect(names()).toEqual([['Um', 'b']])
  })

  it('emoji de um servidor que ainda não estava na lista: relê tudo', async () => {
    await useCustomEmojisStore.getState().load()
    fetched.mockResolvedValueOnce([{ server_id: 's2', server_name: 'Dois', emojis: [emoji('z', 'z', 's2')] }])
    mockEmit({ type: 'emoji:created', payload: { server_id: 's2', emoji: emoji('z', 'z', 's2') } })
    await Promise.resolve()
    await Promise.resolve()
    expect(fetched).toHaveBeenCalledTimes(2)
  })
})
