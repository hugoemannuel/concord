import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  listener: null as ((e: { type: string; payload: unknown }) => void) | null,
  load: vi.fn()
}))
vi.mock('../../../shared/api/ws', () => ({
  onWsEvent: (fn: (e: { type: string; payload: unknown }) => void) => {
    h.listener = fn
    return () => {}
  }
}))
vi.mock('../api/plugins', () => ({}))
vi.mock('../api/authoring', () => ({}))

import { useConnectionStore } from '../../../shared/store/connectionStore'
import { useMyPluginsStore } from '../store/myPluginsStore'
import { usePluginsStore } from '../store/pluginsStore'
import { startPluginsEvents } from './pluginsEventsStart'

describe('startPluginsEvents', () => {
  let stop: () => void
  const start = (): void => void (stop = startPluginsEvents())
  afterEach(() => stop())

  beforeEach(() => {
    h.load.mockReset()
    usePluginsStore.setState({ byServer: { s1: [] }, catalog: null, load: h.load })
  })

  it('servidor carregado: recarrega uma vez', () => {
    start()
    h.listener?.({ type: 'plugins:changed', payload: { server_id: 's1' } })
    expect(h.load).toHaveBeenCalledTimes(1)
    expect(h.load).toHaveBeenCalledWith('s1')
  })

  it('voltou de uma queda: relê os servidores carregados, uma vez por volta', () => {
    h.load.mockResolvedValue(undefined)
    start()
    const ws = useConnectionStore.getState().ws
    useConnectionStore.setState({ ws: { ...ws, reconnectedAt: 1 } })
    useConnectionStore.setState({ online: false })
    expect(h.load.mock.calls).toEqual([['s1']])
    stop()
    useConnectionStore.setState({ ws: { ...ws, reconnectedAt: 2 } })
    expect(h.load).toHaveBeenCalledTimes(1)
  })

  it('servidor não carregado ou outro evento: ignora', () => {
    start()
    h.listener?.({ type: 'plugins:changed', payload: { server_id: 's2' } })
    h.listener?.({ type: 'message:create', payload: { server_id: 's1' } })
    expect(h.load).not.toHaveBeenCalled()
  })

  it('o time decidiu: recarrega os meus plugins, só se já estavam na tela', () => {
    const load = vi.fn()
    start()
    useMyPluginsStore.setState({ plugins: null, load })
    h.listener?.({ type: 'plugins:reviewed', payload: { plugin_id: 'a' } })
    expect(load).not.toHaveBeenCalled()
    useMyPluginsStore.setState({ plugins: [] })
    h.listener?.({ type: 'plugins:reviewed', payload: { plugin_id: 'a' } })
    expect(load).toHaveBeenCalledTimes(1)
  })
})
