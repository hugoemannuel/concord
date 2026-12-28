const mockLive: { event: ((e: { type: string; payload: unknown }) => void) | null; back: (() => void) | null } = { event: null, back: null }
jest.mock('../../../shared/api/ws', () => ({
  onWsEvent: (fn: (e: { type: string; payload: unknown }) => void) => {
    mockLive.event = fn
    return () => (mockLive.event = null)
  }
}))
jest.mock('../../../shared/api/realtime', () => ({
  onRealtimeReconnect: (fn: () => void) => {
    mockLive.back = fn
    return () => (mockLive.back = null)
  }
}))
jest.mock('../api/plugins', () => ({}))
jest.mock('../api/authoring', () => ({}))

import { useMyPluginsStore } from '../store/myPluginsStore'
import { usePluginsStore } from '../store/pluginsStore'
import { startPluginsEvents } from './pluginsEventsStart'

describe('startPluginsEvents', () => {
  const load = jest.fn()
  let stop: () => void

  beforeEach(() => {
    load.mockReset().mockResolvedValue(undefined)
    usePluginsStore.setState({ byServer: { s1: [] }, catalog: null, load })
    stop = startPluginsEvents()
  })
  afterEach(() => stop())

  it('servidor carregado: recarrega uma vez', () => {
    mockLive.event?.({ type: 'plugins:changed', payload: { server_id: 's1' } })
    expect(load.mock.calls).toEqual([['s1']])
  })

  it('voltou de uma queda: relê os servidores carregados; desligado, não ouve mais', () => {
    mockLive.back?.()
    expect(load.mock.calls).toEqual([['s1']])
    stop()
    expect(mockLive).toEqual({ event: null, back: null })
  })

  it('servidor não carregado ou outro evento: ignora', () => {
    mockLive.event?.({ type: 'plugins:changed', payload: { server_id: 's2' } })
    mockLive.event?.({ type: 'message:create', payload: { server_id: 's1' } })
    expect(load).not.toHaveBeenCalled()
  })

  it('o time decidiu: recarrega os meus plugins, só se já estavam na tela', () => {
    const mine = jest.fn()
    useMyPluginsStore.setState({ plugins: null, load: mine })
    mockLive.event?.({ type: 'plugins:reviewed', payload: { plugin_id: 'a' } })
    expect(mine).not.toHaveBeenCalled()
    useMyPluginsStore.setState({ plugins: [] })
    mockLive.event?.({ type: 'plugins:reviewed', payload: { plugin_id: 'a' } })
    expect(mine).toHaveBeenCalledTimes(1)
  })
})
