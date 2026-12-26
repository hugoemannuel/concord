import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LIST_MAX_AGE_MS } from '../../../shared/lib/listLoader'
import { noteWsAlive } from '../../../shared/lib/wsAlive'
import { HEARTBEAT_EVERY_MS } from '../../../shared/lib/wsHeartbeat'
import { INITIAL_WS_STATUS } from '../../../shared/lib/wsStatus'
import { useConnectionStore } from '../../../shared/store/connectionStore'

// Nome do canal da call com outro servidor (ou nenhum) aberto.

const listChannels = vi.fn()
vi.mock('../../servers/api/channels', () => ({ listChannels: (id: string) => listChannels(id) }))

const { CHANNEL_NAMES_TTL_MS, useChannelNameStore } =
  await import('../../servers/store/channelNameStore')
const { channelNameIn, learnOpenServer, watchChannelNames } = await import('./callChannelNames')

const names = (): ReturnType<typeof useChannelNameStore.getState> => useChannelNameStore.getState()
const channel = (id: string, server_id: string, name: string): never =>
  ({ id, server_id, name }) as never
const wsOpen = (openedAt: number | null): void =>
  useConnectionStore.setState({ ws: { ...INITIAL_WS_STATUS, openedAt } })

/** Liga a vigia como o hook: de novo a cada lista que chega. */
const watch = (): (() => void) => watchChannelNames('s1', names().fetchedAt.s1)

let stop: () => void = () => {}
beforeEach(() => {
  vi.useFakeTimers()
  listChannels.mockReset()
  listChannels.mockResolvedValue([channel('c1', 's1', 'Geral')])
  names().reset()
  wsOpen(Date.now() - 1000)
})
afterEach(() => {
  stop()
  vi.useRealTimers()
})

describe('watchChannelNames', () => {
  it('sem a lista, busca na hora; duas telas pedindo juntas fazem um pedido', async () => {
    stop = watch()
    watch()()
    await vi.advanceTimersByTimeAsync(0)
    expect(listChannels).toHaveBeenCalledTimes(1)
    expect(names().nameOf('s1', 'c1')).toBe('Geral')
  })

  it('com o WebSocket aberto não relê a cada minuto, só na rede de segurança', async () => {
    const pongs = setInterval(() => noteWsAlive(Date.now()), HEARTBEAT_EVERY_MS)
    names().learn('s1', [{ id: 'c1', name: 'Geral' }])
    const off = watch()
    stop = () => {
      off()
      clearInterval(pongs)
    }
    await vi.advanceTimersByTimeAsync(LIST_MAX_AGE_MS - CHANNEL_NAMES_TTL_MS)
    expect(listChannels).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(CHANNEL_NAMES_TTL_MS)
    expect(listChannels).toHaveBeenCalledTimes(1)
  })

  it('com o WebSocket fora do ar, relê em 1 minuto', async () => {
    wsOpen(null)
    names().learn('s1', [{ id: 'c1', name: 'Geral' }])
    stop = watch()
    await vi.advanceTimersByTimeAsync(CHANNEL_NAMES_TTL_MS)
    expect(listChannels).toHaveBeenCalledTimes(1)
  })

  it('a busca falhou: fica o nome antigo e tenta de novo', async () => {
    listChannels.mockRejectedValueOnce(new Error('rede fora'))
    stop = watch()
    await vi.advanceTimersByTimeAsync(CHANNEL_NAMES_TTL_MS)
    expect(listChannels).toHaveBeenCalledTimes(2)
    expect(names().nameOf('s1', 'c1')).toBe('Geral')
  })

  it('renomeado com a busca no ar: a resposta de antes não vale e busca de novo', async () => {
    let answer: (list: never[]) => void = () => {}
    listChannels.mockReturnValueOnce(new Promise((r) => (answer = r)))
    stop = watch()
    names().invalidate('s1') // channel:update; ainda não há lista guardada
    listChannels.mockResolvedValue([channel('c1', 's1', 'Papo')])
    answer([channel('c1', 's1', 'Geral')])
    await vi.advanceTimersByTimeAsync(0)
    expect(names().nameOf('s1', 'c1')).toBe('Papo')
    expect(listChannels).toHaveBeenCalledTimes(2)
  })

  it('mudança em outro servidor durante a busca não a repete', async () => {
    stop = watch()
    names().invalidate('s2')
    await vi.advanceTimersByTimeAsync(0)
    expect(listChannels).toHaveBeenCalledTimes(1)
  })

  it('desligada, não pede mais', async () => {
    watch()()
    await vi.advanceTimersByTimeAsync(LIST_MAX_AGE_MS * 2)
    expect(listChannels).toHaveBeenCalledTimes(1)
  })
})

describe('servidor da call aberto', () => {
  it('a lista dele vira o cache; a do servidor anterior é ignorada', () => {
    learnOpenServer('s1', [channel('x1', 's2', 'Outro')])
    expect(names().fetchedAt.s1).toBeUndefined()
    learnOpenServer('s1', [channel('c1', 's1', 'Papo'), channel('x1', 's2', 'Outro')])
    expect(names().nameOf('s1', 'c1')).toBe('Papo')
    expect(names().nameOf('s1', 'x1')).toBeNull()
  })

  it('o nome vem da lista aberta só se o canal for mesmo desse servidor', () => {
    const open = [channel('c1', 's1', 'Papo')]
    expect(channelNameIn(open, 's1', 'c1')).toBe('Papo')
    expect(channelNameIn(open, 's2', 'c1')).toBeUndefined()
    expect(channelNameIn(null, 's1', 'c1')).toBeUndefined()
  })
})
