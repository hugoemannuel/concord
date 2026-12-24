import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  fetchCatalog: vi.fn(),
  fetchServerPlugins: vi.fn(),
  installPlugin: vi.fn(),
  uninstallPlugin: vi.fn(),
  setPluginEnabled: vi.fn()
}))
vi.mock('../api/plugins', () => api)

import { testPlugin } from '../lib/pluginFixture'
import { usePluginsStore } from './pluginsStore'

const plugin = (id: string, enabled: boolean) => testPlugin({ id, name: id, enabled })

describe('pluginsStore', () => {
  beforeEach(() => {
    Object.values(api).forEach((f) => f.mockReset())
    usePluginsStore.setState({ byServer: {}, catalog: null })
  })

  it('load guarda por servidor', async () => {
    api.fetchServerPlugins.mockResolvedValueOnce([plugin('a', true)])
    await usePluginsStore.getState().load('s1')
    expect(usePluginsStore.getState().byServer['s1']).toHaveLength(1)
    expect(usePluginsStore.getState().byServer['s2']).toBeUndefined()
  })

  it('loadCatalog guarda o catálogo', async () => {
    api.fetchCatalog.mockResolvedValueOnce([plugin('a', true)])
    await usePluginsStore.getState().loadCatalog()
    expect(usePluginsStore.getState().catalog).toHaveLength(1)
  })

  it('toggle é otimista', async () => {
    usePluginsStore.setState({ byServer: { s1: [plugin('a', false)] } })
    api.setPluginEnabled.mockResolvedValueOnce(undefined)
    await usePluginsStore.getState().toggle('s1', 'a', true)
    expect(usePluginsStore.getState().byServer['s1'][0].enabled).toBe(true)
    expect(api.setPluginEnabled).toHaveBeenCalledWith('s1', 'a', true, undefined)
  })

  it('toggle guarda o que a pessoa aceitou', async () => {
    usePluginsStore.setState({ byServer: { s1: [plugin('a', false)] } })
    api.setPluginEnabled.mockResolvedValueOnce(undefined)
    await usePluginsStore.getState().toggle('s1', 'a', true, ['contexto'])
    expect(usePluginsStore.getState().byServer['s1'][0].granted).toEqual(['contexto'])
    expect(api.setPluginEnabled).toHaveBeenCalledWith('s1', 'a', true, ['contexto'])
  })

  it('toggle falhando relê do servidor e rejeita', async () => {
    usePluginsStore.setState({ byServer: { s1: [plugin('a', false)] } })
    const err = new Error('x')
    api.setPluginEnabled.mockRejectedValueOnce(err)
    api.fetchServerPlugins.mockResolvedValueOnce([plugin('a', false)])
    await expect(usePluginsStore.getState().toggle('s1', 'a', true)).rejects.toBe(err)
    expect(usePluginsStore.getState().byServer['s1'][0].enabled).toBe(false)
  })

  it('dois toggles, o primeiro falha: o estado final é o do servidor, não o capturado', async () => {
    usePluginsStore.setState({ byServer: { s1: [plugin('a', false), plugin('b', false)] } })
    api.setPluginEnabled.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce(undefined)
    // O servidor difere do valor que o código antigo restauraria (a=false).
    api.fetchServerPlugins.mockResolvedValueOnce([plugin('a', true), plugin('b', true)])
    const r = await Promise.allSettled([
      usePluginsStore.getState().toggle('s1', 'a', true),
      usePluginsStore.getState().toggle('s1', 'b', true)
    ])
    expect(r[0].status).toBe('rejected')
    expect(r[1].status).toBe('fulfilled')
    expect(api.fetchServerPlugins).toHaveBeenCalledWith('s1')
    expect(usePluginsStore.getState().byServer['s1']).toEqual([plugin('a', true), plugin('b', true)])
  })

  it('relido também falhando: rejeita com o erro original', async () => {
    usePluginsStore.setState({ byServer: { s1: [plugin('a', false)] } })
    const err = new Error('original')
    api.setPluginEnabled.mockRejectedValueOnce(err)
    api.fetchServerPlugins.mockRejectedValueOnce(new Error('reload'))
    await expect(usePluginsStore.getState().toggle('s1', 'a', true)).rejects.toBe(err)
  })

  it('install e uninstall recarregam o servidor', async () => {
    api.installPlugin.mockResolvedValue(undefined)
    api.uninstallPlugin.mockResolvedValue(undefined)
    api.fetchServerPlugins.mockResolvedValue([])
    await usePluginsStore.getState().install('s1', 'a')
    await usePluginsStore.getState().uninstall('s1', 'a')
    expect(api.fetchServerPlugins).toHaveBeenCalledTimes(2)
  })
})
